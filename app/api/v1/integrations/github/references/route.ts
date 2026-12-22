import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { accessibleRepository } from "@/lib/github/access";
import { githubRequest } from "@/lib/github/api";

type Issue = { number: number; title: string; state: string; html_url: string; pull_request?: unknown };
type Deployment = { id: number; environment: string; ref: string; created_at: string };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const repositoryId = params.get("repositoryId") ?? "";
  const type = params.get("type");
  if (!/^\d{1,20}$/.test(repositoryId) || (type !== "issues" && type !== "deployments")) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  try {
    const access = await accessibleRepository(session.user.id, membership.workspaceId, repositoryId);
    if (!access) return NextResponse.json({ error: "Repository is unavailable or GitHub access is required" }, { status: 404 });
    const path = `/repos/${encodeURIComponent(access.repository.owner.login)}/${encodeURIComponent(access.repository.name)}`;
    if (type === "issues") {
      const issues = await githubRequest<Issue[]>(`${path}/issues?state=all&sort=updated&per_page=50`, access.token);
      const project = await getActiveProject(session.user.id, membership.workspaceId);
      const links = project ? await prisma.taskIssueLink.findMany({
        where: { workspaceId: membership.workspaceId, repositoryMappingId: access.mapping.id, number: { in: issues.map(i => i.number) }, task: { is: projectWorkScope(session.user.id, project.id, "view_work") } },
        select: { number: true, task: { select: { id: true, title: true } } },
      }) : [];
      return NextResponse.json({ items: issues.filter((issue) => !issue.pull_request).map((issue) => ({ id: String(issue.number), title: `#${issue.number} ${issue.title}`, detail: issue.state, url: issue.html_url, tasks: links.filter(l => l.number === issue.number).map(l => l.task) })) });
    }
    const deployments = await githubRequest<Deployment[]>(`${path}/deployments?per_page=50`, access.token);
    return NextResponse.json({ items: deployments.map((deployment) => ({ id: String(deployment.id), title: deployment.environment, detail: `${deployment.ref} · ${deployment.created_at.slice(0, 10)}`, url: null })) });
  } catch { return NextResponse.json({ error: "Unable to verify GitHub access or load references" }, { status: 502 }); }
}
