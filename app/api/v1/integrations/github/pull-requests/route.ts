import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { accessibleRepository } from "@/lib/github/access";
import { githubRequest } from "@/lib/github/api";
import { prisma } from "@/lib/prisma";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { lockProjectPermission } from "@/lib/project-authorization";
import { allowedGitHubRequestOrigin } from "@/lib/github/request-origin";

type Pull = { id: number; number: number; title: string; state: string; html_url: string; draft: boolean; user: { login: string } | null; base: { ref: string }; head: { ref: string }; created_at: string; updated_at: string; closed_at: string | null; merged_at: string | null };

async function context(repositoryId: string) {
  const session = await auth();
  if (!session?.user.id || !/^\d{1,20}$/.test(repositoryId)) return null;
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return null;
  const project = await getActiveProject(session.user.id, membership.workspaceId);
  if (!project) return null;
  const access = await accessibleRepository(session.user.id, membership.workspaceId, repositoryId);
  if (!access) return null;
  return { userId: session.user.id, membership, project, ...access };
}
function repoPath(owner: string, name: string) { return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`; }

export async function GET(request: Request) {
  const repositoryId = new URL(request.url).searchParams.get("repositoryId") ?? "";
  try {
    const ctx = await context(repositoryId);
    if (!ctx) return NextResponse.json({ error: "Repository is unavailable or GitHub access is required" }, { status: 404 });
    const pulls = await githubRequest<Pull[]>(`${repoPath(ctx.repository.owner.login, ctx.repository.name)}/pulls?state=all&per_page=50&sort=updated`, ctx.token);
    const scope = projectWorkScope(ctx.userId, ctx.project.id, "view_work");
    const links = await prisma.gitHubPullRequestLink.findMany({ where: { workspaceId: ctx.membership.workspaceId, pullRequest: { repositoryMappingId: ctx.mapping.id }, OR: [{ task: { is: scope } }, { decision: { is: scope } }] }, select: { id: true, pullRequest: { select: { githubPullRequestId: true } }, decision: { select: { id: true, title: true, status: true } }, task: { select: { id: true, title: true, status: true } } } });
    return NextResponse.json({ pulls: pulls.map((pull) => ({ number: pull.number, title: pull.title, state: pull.merged_at ? "merged" : pull.state, url: pull.html_url, links: links.filter((link) => link.pullRequest.githubPullRequestId === String(pull.id)).map(({ id, decision, task }) => ({ id, decision, task })) })) });
  } catch { return NextResponse.json({ error: "Unable to verify GitHub access or load pull requests" }, { status: 502 }); }
}

export async function POST(request: Request) {
  if (!allowedGitHubRequestOrigin(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (typeof body?.repositoryId !== "string" || !Number.isSafeInteger(body?.number) || body.number < 1 || !["task", "decision"].includes(body?.type) || typeof body?.targetId !== "string" || body.targetId.length > 128) return NextResponse.json({ error: "Invalid link" }, { status: 400 });
  try {
    const ctx = await context(body.repositoryId);
    if (!ctx) return NextResponse.json({ error: "Repository is unavailable or GitHub access is required" }, { status: 404 });
    const pull = await githubRequest<Pull>(`${repoPath(ctx.repository.owner.login, ctx.repository.name)}/pulls/${body.number}`, ctx.token);
    await prisma.$transaction(async (tx) => {
      await lockProjectPermission(tx, ctx.userId, ctx.membership.workspaceId, ctx.project.id, body.type === "task" ? "manage_tasks" : "manage_decisions");
      await tx.$queryRaw`SELECT id FROM "WorkspaceGitHubRepository" WHERE id = ${ctx.mapping.id} FOR UPDATE`;
      const mapping = await tx.workspaceGitHubRepository.findFirst({ where: { id: ctx.mapping.id, status: "ACTIVE", connection: { status: "CONNECTED", installation: { suspendedAt: null } } }, select: { id: true } });
      if (!mapping) throw new Error("Repository disconnected");
      const target = body.type === "task" ? await tx.task.findFirst({ where: { id: body.targetId, workspaceId: ctx.membership.workspaceId, projectId: ctx.project.id }, select: { id: true } }) : await tx.decision.findFirst({ where: { id: body.targetId, workspaceId: ctx.membership.workspaceId, projectId: ctx.project.id }, select: { id: true } });
      if (!target) throw new Error("Target unavailable");
      const snapshot = { number: pull.number, title: pull.title, state: pull.state, htmlUrl: pull.html_url, authorLogin: pull.user?.login ?? null, isDraft: pull.draft, baseBranch: pull.base.ref, headBranch: pull.head.ref, createdAt: new Date(pull.created_at), updatedAt: new Date(pull.updated_at), closedAt: pull.closed_at ? new Date(pull.closed_at) : null, mergedAt: pull.merged_at ? new Date(pull.merged_at) : null, lastSyncedAt: new Date() };
      const reference = await tx.gitHubPullRequestReference.upsert({ where: { repositoryMappingId_githubPullRequestId: { repositoryMappingId: mapping.id, githubPullRequestId: String(pull.id) } }, create: { workspaceId: ctx.membership.workspaceId, repositoryMappingId: mapping.id, githubPullRequestId: String(pull.id), ...snapshot }, update: snapshot });
      const where = body.type === "task" ? { pullRequestId: reference.id, taskId: target.id } : { pullRequestId: reference.id, decisionId: target.id };
      const existing = await tx.gitHubPullRequestLink.findFirst({ where });
      if (!existing) await tx.gitHubPullRequestLink.create({ data: { workspaceId: ctx.membership.workspaceId, pullRequestId: reference.id, createdById: ctx.userId, ...(body.type === "task" ? { taskId: target.id } : { decisionId: target.id }) } });
    });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Unable to create link. Check workspace and repository access." }, { status: 403 }); }
}
