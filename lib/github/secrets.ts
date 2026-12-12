import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const prefix = "encrypted:v1:";

function encryptionKey() {
  const encoded = process.env.GITHUB_TOKEN_ENCRYPTION_KEY;
  if (!encoded || !/^[A-Za-z0-9+/]{43}=$/.test(encoded)) {
    throw new Error("GITHUB_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  }
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32 || key.toString("base64") !== encoded) {
    throw new Error("GITHUB_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  }
  return key;
}

// The returned value is stored in the existing authorization record in Postgres.
export async function putGitHubSecret(value: string): Promise<string> {
  if (!value || value.length > 16_384) throw new Error("Invalid GitHub secret value");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `${prefix}${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${ciphertext.toString("base64url")}`;
}

export async function getGitHubSecret(ref: string): Promise<string> {
  if (!ref.startsWith(prefix)) throw new Error("GitHub authorization must be reconnected after the secret store change");
  const parts = ref.slice(prefix.length).split(":");
  if (parts.length !== 3 || parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) throw new Error("Invalid encrypted GitHub secret");
  const [iv, tag, ciphertext] = parts.map((part) => Buffer.from(part, "base64url"));
  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) throw new Error("Invalid encrypted GitHub secret");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

// Ciphertext is removed when its authorization record is replaced or deleted.
export async function deleteGitHubSecret(ref: string): Promise<void> {
  void ref;
}
