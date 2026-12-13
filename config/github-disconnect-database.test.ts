import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";

vi.mock("server-only", () => ({}));
import { prisma } from "@/lib/prisma";
import { disconnectGitHubUserAuthorization, saveGitHubUserAuthorization } from "@/lib/github/oauth";

const enabled = process.env.PROJECT_INTEGRATION_TEST === "1";
const database = enabled ? new URL(process.env.DATABASE_URL!) : null;
if (enabled && (!database || !["localhost", "127.0.0.1", "[::1]"].includes(database.hostname) || !/^\/meldora_migration_test_[a-f0-9]{12}$/.test(database.pathname))) {
  throw new Error("GitHub disconnect tests require the temporary local migration test database");
}

describe.skipIf(!enabled)("GitHub account disconnect", () => {
  beforeAll(() => { process.env.GITHUB_TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64"); });
  afterAll(async () => { await prisma.$disconnect(); });

  it("clears credentials, cancels callbacks and permits connecting a different account without removing workspace connections", async () => {
    const authorization = await prisma.gitHubUserAuthorization.create({ data: { userId: "u1", githubUserId: "101", githubLogin: "first", accessTokenSecretRef: "encrypted:v1:old", refreshTokenSecretRef: "encrypted:v1:refresh" } });
    const other = await prisma.gitHubUserAuthorization.create({ data: { userId: "u2", githubUserId: "102", githubLogin: "other", accessTokenSecretRef: "encrypted:v1:other" } });
    const installation = await prisma.gitHubInstallation.create({ data: { githubInstallationId: "1", githubAccountId: "2", githubAccountLogin: "first", githubAccountType: "User" } });
    await prisma.workspaceGitHubConnection.create({ data: { workspaceId: "w1", installationId: installation.id, connectedById: "u1", authorizationId: authorization.id, status: "CONNECTED", connectedAt: new Date(), verifiedAt: new Date() } });
    const expiresAt = new Date(Date.now() + 60_000);
    await prisma.gitHubConnectionAttempt.create({ data: { userId: "u1", workspaceId: "w1", flow: "USER_AUTHORIZATION", stateHash: "old-attempt", consumedAt: new Date(), expiresAt } });

    await disconnectGitHubUserAuthorization("u1");
    const disconnected = await prisma.gitHubUserAuthorization.findUniqueOrThrow({ where: { userId: "u1" } });
    expect(disconnected.revokedAt).not.toBeNull();
    expect(disconnected.accessTokenSecretRef).toBe("");
    expect(disconnected.refreshTokenSecretRef).toBeNull();
    expect(disconnected.githubUserId).not.toBe("101");
    expect(await prisma.gitHubConnectionAttempt.count({ where: { userId: "u1" } })).toBe(0);
    expect(await prisma.workspaceGitHubConnection.count({ where: { authorizationId: authorization.id, status: "CONNECTED" } })).toBe(1);
    expect((await prisma.gitHubUserAuthorization.findUniqueOrThrow({ where: { id: other.id } })).accessTokenSecretRef).toBe("encrypted:v1:other");

    await expect(saveGitHubUserAuthorization("u1", { id: 103, login: "new" }, { access_token: "fake-token" }, "old-attempt")).rejects.toThrow("cancelled or expired");
    await prisma.gitHubConnectionAttempt.create({ data: { userId: "u1", workspaceId: "w1", flow: "USER_AUTHORIZATION", stateHash: "new-attempt", consumedAt: new Date(), expiresAt } });
    await saveGitHubUserAuthorization("u1", { id: 103, login: "new" }, { access_token: "fake-token" }, "new-attempt");
    const reconnected = await prisma.gitHubUserAuthorization.findUniqueOrThrow({ where: { userId: "u1" } });
    expect(reconnected.githubUserId).toBe("103");
    expect(reconnected.githubLogin).toBe("new");
    expect(reconnected.revokedAt).toBeNull();
    expect(reconnected.accessTokenSecretRef).toMatch(/^encrypted:v1:/);
  });
});
