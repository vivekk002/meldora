import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { decisionContext, decisionError } from "@/lib/decision-api";
import { projectWorkScope } from "@/lib/active-project";
import { lockProjectPermission } from "@/lib/project-authorization";
import { accessibleRepository } from "@/lib/github/access";
import { githubRequest } from "@/lib/github/api";
import { allowedGitHubRequestOrigin } from "@/lib/github/request-origin";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

const identifier = z.string().min(1).max(128);
type Access = NonNullable<Awaited<ReturnType<typeof accessibleRepository>>>;
type Issue = { title: string; number: number; state: string; state_reason?: string; pull_request?: unknown };
const missing = () => NextResponse.json({ error: "Issue unavailable. Check the task, connected repository and GitHub access." }, { status: 404 });

async function getIssue(access: Access, number: number) {
  const repo = access.repository.full_name;
  const path = "/repos/" + repo.split("/").map(encodeURIComponent).join("/") + "/issues/" + number;
  const issue = await githubRequest<Issue>(path, access.token);
  if (issue.pull_request || issue.number !== number) return null;
  return { title: issue.title, number, state: issue.state, repository: repo,
    completed: issue.state === "closed" && issue.state_reason === "completed", url: `https://github.com/${repo}/issues/${number}` };
}

export async function GET(request: Request) {
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const taskId = new URL(request.url).searchParams.get("taskId");
    if (!taskId || taskId.length > 128) return missing();
    const links = await prisma.taskIssueLink.findMany({
      where: { workspaceId, taskId, task: { is: projectWorkScope(userId, projectId, "view_work") }, repositoryMapping: { status: "ACTIVE" } },
      select: { id: true, number: true, repositoryMappingId: true, repositoryMapping: { select: { repository: { select: { githubRepositoryId: true } } } } },
      orderBy: { createdAt: "desc" },
    });
    const checks = new Map<string, ReturnType<typeof accessibleRepository>>();
    let unavailable = false;
    const issues = await Promise.all(links.map(async link => {
      const repoId = link.repositoryMapping.repository.githubRepositoryId;
      try {
        if (!checks.has(repoId)) checks.set(repoId, accessibleRepository(userId, workspaceId, repoId));
        const access = await checks.get(repoId);
        if (!access || link.repositoryMappingId !== access.mapping.id) return null;
        const issue = await getIssue(access, link.number);
        return issue && { id: link.id, ...issue };
      } catch { unavailable = true; return null; }
    }));
    return NextResponse.json({ issues: issues.filter(Boolean), unavailable }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return decisionError(error); }
}

const input = z.union([
  z.object({ taskId: identifier, url: z.string().trim().max(512) }).strict(),
  z.object({ taskId: identifier, linkId: identifier }).strict(),
]);

async function mutate(request: Request, remove: boolean) {
  if (!allowedGitHubRequestOrigin(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  const body = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in body && body.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  const parsed = input.safeParse("value" in body ? body.value : null);
  if (!parsed.success || remove !== ("linkId" in parsed.data)) return missing();
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const body = parsed.data;
    const { taskId } = body;
    const scope = { workspaceId, ...projectWorkScope(userId, projectId, "manage_tasks") };
    if (!await prisma.task.findFirst({ where: { id: taskId, ...scope }, select: { id: true } })) return missing();
    const url = "url" in body ? /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/(\d+)\/?(?:[?#].*)?$/i.exec(body.url) : null;
    const number = Number(url?.[2]);
    if (!remove && (!url || !Number.isInteger(number) || number < 1 || number > 2147483647)) {
      return NextResponse.json({ error: "Paste a GitHub issue URL from a connected repository." }, { status: 400 });
    }
    const mapping = await prisma.workspaceGitHubRepository.findFirst({
      where: { workspaceId, status: "ACTIVE", ...("linkId" in body ? { taskIssues: { some: { id: body.linkId, taskId } } }
        : { repository: { fullName: { equals: url![1], mode: "insensitive" } } }) },
      select: { id: true, repository: { select: { githubRepositoryId: true } } },
    });
    if (!mapping) return missing();
    const access = await accessibleRepository(userId, workspaceId, mapping.repository.githubRepositoryId);
    if (!access || access.mapping.id !== mapping.id) return missing();
    if (!remove && (access.repository.full_name.toLowerCase() !== url![1].toLowerCase() || !await getIssue(access, number).catch(() => null))) return missing();
    const ok = await prisma.$transaction(async tx => {
      await lockProjectPermission(tx, userId, workspaceId, projectId, "manage_tasks");
      const where = { workspaceId, taskId, repositoryMappingId: mapping.id };
      if ("linkId" in body) return (await tx.taskIssueLink.deleteMany({ where: { ...where, id: body.linkId, task: { is: scope } } })).count === 1;
      if (!await tx.task.findFirst({ where: { id: taskId, ...scope }, select: { id: true } })) return false;
      if (!await tx.workspaceGitHubRepository.findFirst({ where: { id: mapping.id, workspaceId, status: "ACTIVE", connection: { status: "CONNECTED", installation: { suspendedAt: null } } } })) return false;
      await tx.taskIssueLink.createMany({ data: [{ ...where, number }], skipDuplicates: true });
      return true;
    });
    return ok ? NextResponse.json({ ok }) : missing();
  } catch (error) { return decisionError(error); }
}

export const POST = (request: Request) => mutate(request, false);
export const DELETE = (request: Request) => mutate(request, true);
