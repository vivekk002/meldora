import "server-only";

import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { SecretsManagerClient, PutSecretValueCommand, CreateSecretCommand, GetSecretValueCommand, DeleteSecretCommand } from "@aws-sdk/client-secrets-manager";

type LocalSecretRecord = { iv: string; tag: string; ciphertext: string };

function localKey() {
  const encoded = process.env.GITHUB_TOKEN_ENCRYPTION_KEY;
  if (!encoded) throw new Error("GITHUB_TOKEN_ENCRYPTION_KEY is required for the local GitHub secret store");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) throw new Error("GITHUB_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  return key;
}

function isAwsSecretStore() {
  if (process.env.GITHUB_SECRET_STORE === "aws") return true;
  if (process.env.NODE_ENV === "production") throw new Error("Production GitHub tokens must use AWS Secrets Manager");
  return false;
}

function localSecretPath(ref: string) {
  const name = ref.slice("local:".length);
  if (!/^[0-9a-f-]{36}$/i.test(name)) throw new Error("Invalid local GitHub secret reference");
  return path.join(process.cwd(), ".local-private", "github-secrets", `${name}.json`);
}

function awsClient() {
  return new SecretsManagerClient({});
}

export async function putGitHubSecret(value: string): Promise<string> {
  if (!value || value.length > 16_384) throw new Error("Invalid GitHub secret value");
  if (isAwsSecretStore()) {
    const client = awsClient();
    const prefix = process.env.GITHUB_SECRET_PREFIX || "meldora/github/";
    const name = `${prefix}${randomUUID()}`;
    try {
      await client.send(new CreateSecretCommand({ Name: name, SecretString: value }));
    } catch (error) {
      if ((error as { name?: string }).name !== "ResourceExistsException") throw error;
      await client.send(new PutSecretValueCommand({ SecretId: name, SecretString: value }));
    }
    return `aws:${name}`;
  }

  const id = randomUUID();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", localKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const record: LocalSecretRecord = {
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
  const target = localSecretPath(`local:${id}`);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, JSON.stringify(record), { flag: "wx", mode: 0o600 });
  return `local:${id}`;
}

export async function getGitHubSecret(ref: string): Promise<string> {
  if (ref.startsWith("aws:") && isAwsSecretStore()) {
    const client = awsClient();
    const result = await client.send(new GetSecretValueCommand({ SecretId: ref.slice("aws:".length) }));
    if (!result.SecretString) throw new Error("GitHub secret is unavailable");
    return result.SecretString;
  }
  if (!ref.startsWith("local:") || isAwsSecretStore()) throw new Error("GitHub secret reference does not match the configured secret store");
  const record = JSON.parse(await readFile(localSecretPath(ref), "utf8")) as LocalSecretRecord;
  const decipher = createDecipheriv("aes-256-gcm", localKey(), Buffer.from(record.iv, "base64"));
  decipher.setAuthTag(Buffer.from(record.tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(record.ciphertext, "base64")), decipher.final()]).toString("utf8");
}

export async function deleteGitHubSecret(ref: string): Promise<void> {
  if (ref.startsWith("aws:") && isAwsSecretStore()) {
    const client = awsClient();
    await client.send(new DeleteSecretCommand({ SecretId: ref.slice("aws:".length), ForceDeleteWithoutRecovery: true }));
    return;
  }
  if (!ref.startsWith("local:") || isAwsSecretStore()) throw new Error("GitHub secret reference does not match the configured secret store");
  await unlink(localSecretPath(ref)).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
}
