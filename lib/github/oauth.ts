import "server-only";

import { prisma } from "@/lib/prisma";
import { deleteGitHubSecret, getGitHubSecret, putGitHubSecret } from "./secrets";
import { githubRequest, type GitHubUserData } from "./api";
import { logger } from "@/lib/logger";

type OAuthTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  refresh_token_expires_in?: number;
  error?: string;
};

function oauthConfig() {
  const clientId = process.env.GITHUB_APP_CLIENT_ID;
  const clientSecret = process.env.GITHUB_APP_CLIENT_SECRET;
  const redirectUri = process.env.GITHUB_APP_CALLBACK_URL;
  if (!clientId || !clientSecret || !redirectUri) throw new Error("GitHub App OAuth settings are not configured");
  const callback = new URL(redirectUri);
  if (process.env.NODE_ENV === "production" && callback.protocol !== "https:") throw new Error("GitHub callback URL must use HTTPS in production");
  return { clientId, clientSecret, redirectUri };
}

export function getGitHubAppSlug() {
  const slug = process.env.GITHUB_APP_SLUG;
  if (!slug || !/^[a-z0-9-]{1,100}$/i.test(slug)) throw new Error("GitHub App slug is not configured");
  return slug;
}

export async function exchangeGitHubCode(code: string, verifier: string): Promise<OAuthTokenResponse & { access_token: string }> {
  if (!/^[A-Za-z0-9_-]{1,512}$/.test(code)) throw new Error("Invalid GitHub authorization code");
  const { clientId, clientSecret, redirectUri } = oauthConfig();
  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    cache: "no-store",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirectUri, code_verifier: verifier }),
  });
  if (!response.ok) throw new Error("GitHub authorization could not be completed");
  const result = await response.json() as OAuthTokenResponse;
  if (!result.access_token || result.error) {
    const knownErrors: Record<string, string> = {
      incorrect_client_credentials: "GitHub rejected the app credentials",
      bad_verification_code: "GitHub rejected the authorization code",
      redirect_uri_mismatch: "GitHub rejected the callback URL",
    };
    throw new Error(knownErrors[result.error ?? ""] ?? "GitHub authorization was denied or expired");
  }
  return result as OAuthTokenResponse & { access_token: string };
}

export async function refreshGitHubUserToken(refreshToken: string) {
  const { clientId, clientSecret } = oauthConfig();
  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    cache: "no-store",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, grant_type: "refresh_token", refresh_token: refreshToken }),
  });
  if (!response.ok) throw new Error("GitHub authorization needs to be renewed");
  const result = await response.json() as OAuthTokenResponse;
  if (!result.access_token || result.error) throw new Error("GitHub authorization needs to be renewed");
  return result as OAuthTokenResponse & { access_token: string };
}

export async function fetchGitHubUser(accessToken: string) {
  return githubRequest<GitHubUserData>("/user", accessToken);
}

export async function saveGitHubUserAuthorization(userId: string, githubUser: GitHubUserData, tokens: OAuthTokenResponse & { access_token: string }, attemptStateHash: string) {
  const accessRef = await putGitHubSecret(tokens.access_token);
  let refreshRef: string | null = null;
  try {
    if (tokens.refresh_token) refreshRef = await putGitHubSecret(tokens.refresh_token);
    const { updated, existing } = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      const attempt = await tx.gitHubConnectionAttempt.findFirst({ where: { stateHash: attemptStateHash, userId, flow: "USER_AUTHORIZATION", consumedAt: { not: null }, expiresAt: { gt: new Date() } }, select: { id: true } });
      if (!attempt) throw new Error("GitHub authorization was cancelled or expired");
      const existing = await tx.gitHubUserAuthorization.findUnique({ where: { userId } });
      if (existing) await tx.$queryRaw`SELECT "id" FROM "GitHubUserAuthorization" WHERE "id" = ${existing.id} FOR UPDATE`;
      if (existing && !existing.revokedAt && existing.githubUserId !== String(githubUser.id)) throw new Error("Disconnect the current GitHub account before switching accounts");
      const updated = await tx.gitHubUserAuthorization.upsert({
      where: { userId },
      create: {
        userId,
        githubUserId: String(githubUser.id),
        githubLogin: githubUser.login,
        accessTokenSecretRef: accessRef,
        refreshTokenSecretRef: refreshRef,
        accessTokenExpiresAt: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null,
        refreshTokenExpiresAt: tokens.refresh_token_expires_in ? new Date(Date.now() + tokens.refresh_token_expires_in * 1000) : null,
        scopes: ["offline_access"],
        verifiedAt: new Date(),
        revokedAt: null,
      },
      update: {
        githubUserId: String(githubUser.id),
        githubLogin: githubUser.login,
        accessTokenSecretRef: accessRef,
        refreshTokenSecretRef: refreshRef,
        accessTokenExpiresAt: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null,
        refreshTokenExpiresAt: tokens.refresh_token_expires_in ? new Date(Date.now() + tokens.refresh_token_expires_in * 1000) : null,
        scopes: ["offline_access"],
        verifiedAt: new Date(),
        revokedAt: null,
      },
    });
      await tx.gitHubConnectionAttempt.delete({ where: { id: attempt.id } });
      return { updated, existing };
    });
    if (existing?.accessTokenSecretRef) await deleteGitHubSecret(existing.accessTokenSecretRef).catch(() => undefined);
    if (existing?.refreshTokenSecretRef) await deleteGitHubSecret(existing.refreshTokenSecretRef).catch(() => undefined);
    return updated;
  } catch (error) {
    await deleteGitHubSecret(accessRef).catch(() => undefined);
    if (refreshRef) await deleteGitHubSecret(refreshRef).catch(() => undefined);
    throw error;
  }
}

/** Disconnect this user only. Shared repository installations are left intact. */
export async function disconnectGitHubUserAuthorization(userId: string) {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    await tx.gitHubConnectionAttempt.deleteMany({ where: { userId } });
    const existing = await tx.gitHubUserAuthorization.findUnique({ where: { userId } });
    if (!existing) return;
    await tx.$queryRaw`SELECT "id" FROM "GitHubUserAuthorization" WHERE "id" = ${existing.id} FOR UPDATE`;
    await tx.gitHubUserAuthorization.update({ where: { id: existing.id }, data: {
      githubUserId: `disconnected:${existing.id}`, githubLogin: "", accessTokenSecretRef: "", refreshTokenSecretRef: null,
      accessTokenExpiresAt: null, refreshTokenExpiresAt: null, scopes: [], verifiedAt: null, revokedAt: new Date(),
    } });
  });
}

export async function getGitHubUserAccessToken(authorization: {
  id: string;
  accessTokenSecretRef: string;
  refreshTokenSecretRef: string | null;
  accessTokenExpiresAt: Date | null;
  refreshTokenExpiresAt: Date | null;
  revokedAt: Date | null;
}) {
  if (authorization.revokedAt) throw new Error("GitHub authorization has been revoked");
  if (!authorization.accessTokenExpiresAt || authorization.accessTokenExpiresAt.getTime() > Date.now() + 60_000) {
    return getGitHubSecret(authorization.accessTokenSecretRef);
  }
  if (!authorization.refreshTokenSecretRef || (authorization.refreshTokenExpiresAt && authorization.refreshTokenExpiresAt <= new Date())) {
    throw new Error("GitHub authorization has expired");
  }
  const createdRefs: string[] = [];
  let refreshed: { token: string; staleRefs: string[] };
  try {
    refreshed = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "GitHubUserAuthorization" WHERE id = ${authorization.id} FOR UPDATE`;
      const current = await tx.gitHubUserAuthorization.findUniqueOrThrow({ where: { id: authorization.id } });
      if (current.revokedAt) throw new Error("GitHub authorization has been revoked");
      if (!current.accessTokenExpiresAt || current.accessTokenExpiresAt.getTime() > Date.now() + 60_000) return { token: await getGitHubSecret(current.accessTokenSecretRef), staleRefs: [] };
      if (!current.refreshTokenSecretRef || (current.refreshTokenExpiresAt && current.refreshTokenExpiresAt <= new Date())) throw new Error("GitHub authorization has expired");
      const oldRefresh = await getGitHubSecret(current.refreshTokenSecretRef);
      const tokens = await refreshGitHubUserToken(oldRefresh);
      const accessRef = await putGitHubSecret(tokens.access_token);
      createdRefs.push(accessRef);
      let refreshRef: string | null = null;
      if (tokens.refresh_token) {
        refreshRef = await putGitHubSecret(tokens.refresh_token);
        createdRefs.push(refreshRef);
      }
      await tx.gitHubUserAuthorization.update({
        where: { id: authorization.id },
        data: {
          accessTokenSecretRef: accessRef,
          refreshTokenSecretRef: refreshRef,
          accessTokenExpiresAt: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null,
          refreshTokenExpiresAt: tokens.refresh_token_expires_in ? new Date(Date.now() + tokens.refresh_token_expires_in * 1000) : null,
          verifiedAt: new Date(),
        },
      });
      return { token: tokens.access_token, staleRefs: [current.accessTokenSecretRef, current.refreshTokenSecretRef].filter((ref): ref is string => Boolean(ref)) };
    }, { timeout: 30000 });
  } catch (error) {
    await Promise.allSettled(createdRefs.map((ref) => deleteGitHubSecret(ref)));
    throw error;
  }
  const cleanup = await Promise.allSettled(refreshed.staleRefs.map((ref) => deleteGitHubSecret(ref)));
  if (cleanup.some((result) => result.status === "rejected")) logger.warn("Could not remove one or more old GitHub token secrets");
  return refreshed.token;
}
