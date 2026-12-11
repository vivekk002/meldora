import "server-only";

import { createSign } from "node:crypto";

const API_BASE = "https://api.github.com";
const API_VERSION = "2026-03-10";

export class GitHubApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "GitHubApiError";
  }
}

export type GitHubAccount = {
  id: number;
  login: string;
  type: string;
};

export type GitHubRepositoryData = {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  private: boolean;
  archived: boolean;
  default_branch: string | null;
  updated_at: string | null;
  owner: { login: string };
};

export type GitHubInstallationData = {
  id: number;
  account: GitHubAccount | null;
  suspended_at: string | null;
};

export type GitHubUserData = { id: number; login: string };

function appConfig() {
  const appId = process.env.GITHUB_APP_ID;
  const encodedKey = process.env.GITHUB_APP_PRIVATE_KEY_BASE64;
  if (!appId || !/^\d+$/.test(appId) || !encodedKey) {
    throw new Error("GitHub App credentials are not configured");
  }
  const privateKey = Buffer.from(encodedKey, "base64").toString("utf8");
  if (!privateKey.includes("BEGIN") || !privateKey.includes("PRIVATE KEY")) {
    throw new Error("GITHUB_APP_PRIVATE_KEY_BASE64 is invalid");
  }
  return { appId, privateKey };
}

function base64url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

export function createGitHubAppJwt() {
  const { appId, privateKey } = appConfig();
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${base64url(JSON.stringify({ iat: now - 30, exp: now + 8 * 60, iss: appId }))}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  return `${unsigned}.${signer.sign(privateKey).toString("base64url")}`;
}

export async function githubRequest<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("Invalid GitHub API path");
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": API_VERSION,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    const message = response.status === 401 || response.status === 403
      ? "GitHub authorization is expired or does not permit this operation"
      : `GitHub request failed with status ${response.status}`;
    throw new GitHubApiError(response.status, message);
  }
  return response.json() as Promise<T>;
}

export async function getUserGitHubInstallations(token: string): Promise<GitHubInstallationData[]> {
  const all: GitHubInstallationData[] = [];
  for (let page = 1; page <= 10; page++) {
    const result = await githubRequest<{ installations: GitHubInstallationData[] }>(`/user/installations?per_page=100&page=${page}`, token);
    all.push(...result.installations);
    if (result.installations.length < 100) return all;
  }
  throw new GitHubApiError(400, "GitHub returned too many installations to verify");
}

export async function getUserInstallationRepositories(token: string, installationId: string): Promise<GitHubRepositoryData[]> {
  if (!/^\d{1,20}$/.test(installationId)) throw new Error("Invalid GitHub installation ID");
  const all: GitHubRepositoryData[] = [];
  for (let page = 1; page <= 20; page++) {
    const result = await githubRequest<{ repositories: GitHubRepositoryData[] }>(`/user/installations/${installationId}/repositories?per_page=100&page=${page}`, token);
    all.push(...result.repositories);
    if (result.repositories.length < 100) return all;
  }
  throw new GitHubApiError(400, "GitHub returned too many repositories to verify");
}

export async function createInstallationToken(installationId: string, repositoryIds?: string[]) {
  if (!/^\d{1,20}$/.test(installationId)) throw new Error("Invalid GitHub installation ID");
  const ids = repositoryIds?.map((id) => {
    if (!/^\d{1,20}$/.test(id)) throw new Error("Invalid GitHub repository ID");
    return Number(id);
  });
  return githubRequest<{ token: string; expires_at: string }>(`/app/installations/${installationId}/access_tokens`, createGitHubAppJwt(), {
    method: "POST",
    body: JSON.stringify(ids ? { repository_ids: ids } : {}),
  });
}
