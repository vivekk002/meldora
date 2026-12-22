import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { lockWorkspaceManage } from "@/lib/workspace-authorization";
import { getGitHubUserAccessToken } from "@/lib/github/oauth";
import { getUserGitHubInstallations, getUserInstallationRepositories } from "@/lib/github/api";
import { allowedGitHubRequestOrigin } from "@/lib/github/request-origin";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

async function context() {
  const session = await auth();
  if (!session?.user.id) return null;
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return null;
  return { userId: session.user.id, membership };
}

export async function GET() {
  const ctx = await context();
  if (!ctx) return NextResponse.json({ error: "Sign in and select a workspace" }, { status: 401 });
  const authorization = await prisma.gitHubUserAuthorization.findUnique({ where: { userId: ctx.userId } });
  if (!authorization || authorization.revokedAt) return NextResponse.json({ authorized: false, isAdmin: ctx.membership.role === "ADMIN" });
  if (!authorization.accessTokenSecretRef.startsWith("encrypted:v1:")) return NextResponse.json({ authorized: false, isAdmin: ctx.membership.role === "ADMIN" });
  try {
    const token = await getGitHubUserAccessToken(authorization);
    const installations = await getUserGitHubInstallations(token);
    const mappings = await prisma.workspaceGitHubRepository.findMany({ where: { workspaceId: ctx.membership.workspaceId, status: { not: "DISCONNECTED" }, workspace: { members: { some: { userId: ctx.userId } } } }, select: { status: true, connection: { select: { status: true, installation: { select: { suspendedAt: true } } } }, repository: { select: { githubRepositoryId: true } } } });
    const selected = new Set(mappings.filter((mapping) => mapping.status === "ACTIVE" && mapping.connection.status === "CONNECTED" && !mapping.connection.installation.suspendedAt).map((mapping) => mapping.repository.githubRepositoryId));
    const accessible = await Promise.all(installations.filter((installation) => installation.account && !installation.suspended_at).map(async (installation) => {
      const repositories = await getUserInstallationRepositories(token, String(installation.id));
      return { id: String(installation.id), account: installation.account!.login, repositories: repositories.filter((repo) => ctx.membership.role === "ADMIN" || selected.has(String(repo.id))).map((repo) => ({ id: String(repo.id), name: repo.full_name, private: repo.private, selected: selected.has(String(repo.id)) })) };
    }));
    const visible = new Set(accessible.flatMap((installation) => installation.repositories.map((repo) => repo.id)));
    // Never reveal names or identifiers of repositories the current viewer cannot access.
    const needsAttention = ctx.membership.role === "ADMIN" && mappings.some((mapping) => !selected.has(mapping.repository.githubRepositoryId) || !visible.has(mapping.repository.githubRepositoryId));
    return NextResponse.json({ authorized: true, login: authorization.githubLogin, isAdmin: ctx.membership.role === "ADMIN", canWrite: ctx.membership.role !== "VIEWER", needsAttention, installations: accessible });
  } catch {
    return NextResponse.json({ error: "GitHub access could not be verified. Reconnect your GitHub account and try again." }, { status: 502 });
  }
}

export async function POST(request: Request) {
  const ctx = await context();
  if (!ctx) return NextResponse.json({ error: "Sign in and select a workspace" }, { status: 401 });
  if (ctx.membership.role !== "ADMIN" || !allowedGitHubRequestOrigin(request)) return NextResponse.json({ error: "Workspace admin access and an allowed app origin are required" }, { status: 403 });
  const input = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in input && input.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  const body = ("value" in input ? input.value : null) as { installationId?: string; repositoryIds?: string[] } | null;
  if (!body || typeof body.installationId !== "string" || !/^\d{1,20}$/.test(body.installationId) || !Array.isArray(body.repositoryIds) || body.repositoryIds.length > 100 || body.repositoryIds.some((id: unknown) => typeof id !== "string" || !/^\d{1,20}$/.test(id))) return NextResponse.json({ error: "Invalid repository selection" }, { status: 400 });
  const { installationId, repositoryIds } = body;
  const authorization = await prisma.gitHubUserAuthorization.findUnique({ where: { userId: ctx.userId } });
  if (!authorization || authorization.revokedAt) return NextResponse.json({ error: "Connect your GitHub account first" }, { status: 403 });
  try {
    const token = await getGitHubUserAccessToken(authorization);
    const installation = (await getUserGitHubInstallations(token)).find((entry) => String(entry.id) === installationId && entry.account && !entry.suspended_at);
    if (!installation?.account) return NextResponse.json({ error: "Installation is unavailable" }, { status: 404 });
    const accessible = await getUserInstallationRepositories(token, installationId);
    const chosen = accessible.filter((repo) => repositoryIds.includes(String(repo.id)));
    if (chosen.length !== new Set(repositoryIds).size) return NextResponse.json({ error: "A selected repository is no longer accessible" }, { status: 403 });
    await prisma.$transaction(async (tx) => {
      await lockWorkspaceManage(tx, ctx.userId, ctx.membership.workspaceId);
      const currentAuth = await tx.gitHubUserAuthorization.findFirst({ where: { id: authorization.id, userId: ctx.userId, revokedAt: null } });
      if (!currentAuth) throw new Error("Authorization revoked");
      const githubInstallation = await tx.gitHubInstallation.upsert({ where: { githubInstallationId: installationId }, create: { githubInstallationId: installationId, githubAccountId: String(installation.account!.id), githubAccountLogin: installation.account!.login, githubAccountType: installation.account!.type }, update: { githubAccountId: String(installation.account!.id), githubAccountLogin: installation.account!.login, githubAccountType: installation.account!.type, suspendedAt: null } });
      const now = new Date();
      const connection = await tx.workspaceGitHubConnection.upsert({ where: { workspaceId_installationId: { workspaceId: ctx.membership.workspaceId, installationId: githubInstallation.id } }, create: { workspaceId: ctx.membership.workspaceId, installationId: githubInstallation.id, connectedById: ctx.userId, authorizationId: authorization.id, status: "CONNECTED", connectedAt: now, verifiedAt: now }, update: { connectedById: ctx.userId, authorizationId: authorization.id, status: "CONNECTED", connectedAt: now, verifiedAt: now, disconnectedAt: null } });
      for (const repo of chosen) {
        const data = { ownerLogin: repo.owner.login, name: repo.name, fullName: repo.full_name, htmlUrl: repo.html_url, isPrivate: repo.private, isArchived: repo.archived, defaultBranch: repo.default_branch, githubUpdatedAt: repo.updated_at ? new Date(repo.updated_at) : null };
        const record = await tx.gitHubRepository.upsert({ where: { githubRepositoryId: String(repo.id) }, create: { githubRepositoryId: String(repo.id), installationId: githubInstallation.id, ...data }, update: data });
        if (record.installationId !== githubInstallation.id) throw new Error("Repository installation changed; reconnect required");
        await tx.workspaceGitHubRepository.upsert({ where: { workspaceId_repositoryId: { workspaceId: ctx.membership.workspaceId, repositoryId: record.id } }, create: { workspaceId: ctx.membership.workspaceId, connectionId: connection.id, installationId: githubInstallation.id, repositoryId: record.id, selectedById: ctx.userId }, update: { connectionId: connection.id, selectedById: ctx.userId, status: "ACTIVE", disconnectedAt: null } });
        await tx.gitHubAuditEvent.create({ data: { workspaceId: ctx.membership.workspaceId, actorId: ctx.userId, action: "repository_selected", githubInstallationId: installationId, githubRepositoryId: String(repo.id) } });
      }
    }, { timeout: 30000 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to connect repositories. Check your access and try again." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const ctx = await context();
  if (!ctx) return NextResponse.json({ error: "Sign in and select a workspace" }, { status: 401 });
  if (ctx.membership.role !== "ADMIN" || !allowedGitHubRequestOrigin(request)) return NextResponse.json({ error: "Workspace admin access and an allowed app origin are required" }, { status: 403 });
  const input = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in input && input.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  const body = ("value" in input ? input.value : null) as { repositoryId?: string } | null;
  if (typeof body?.repositoryId !== "string" || !/^\d{1,20}$/.test(body.repositoryId)) return NextResponse.json({ error: "Invalid repository" }, { status: 400 });
  try {
    await prisma.$transaction(async (tx) => {
      await lockWorkspaceManage(tx, ctx.userId, ctx.membership.workspaceId);
      const mapping = await tx.workspaceGitHubRepository.findFirst({ where: { workspaceId: ctx.membership.workspaceId, repository: { githubRepositoryId: body.repositoryId } }, select: { id: true, repository: { select: { githubRepositoryId: true, installation: { select: { githubInstallationId: true } } } } } });
      if (!mapping) return;
      await tx.workspaceGitHubRepository.update({ where: { id: mapping.id }, data: { status: "DISCONNECTED", disconnectedAt: new Date() } });
      await tx.gitHubAuditEvent.create({ data: { workspaceId: ctx.membership.workspaceId, actorId: ctx.userId, action: "repository_disconnected", githubInstallationId: mapping.repository.installation.githubInstallationId, githubRepositoryId: mapping.repository.githubRepositoryId } });
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to disconnect repository" }, { status: 500 });
  }
}
