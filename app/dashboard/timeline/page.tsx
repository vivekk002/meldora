import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { accessibleRepository } from "@/lib/github/access";
import { prisma } from "@/lib/prisma";
import { authorizedWorkspaceWhere } from "@/lib/workspace-authorization";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { WorkPage, WorkPageHeader } from "@/components/dashboard/work-page";

type Entry = { id: string; at: Date; actor: string; action: string; source: string; href: string; related?: { title: string; href: string } };
const decisionHref = (id: string) => `/dashboard/decisions?decision=${encodeURIComponent(id)}`;
const taskHref = (id: string) => `/dashboard/tasks?task=${encodeURIComponent(id)}`;
const documentHref = (id: string) => `/dashboard/documents/${encodeURIComponent(id)}`;
const githubHref = (url: string) => {
  try { const parsed = new URL(url); return parsed.protocol === "https:" && parsed.hostname === "github.com" ? parsed.toString() : "/dashboard/github"; }
  catch { return "/dashboard/github"; }
};
const person = (name: string | null) => name || "A team member";
const decisionAction: Record<string, string> = { CREATED: "created a decision", UPDATED: "updated a decision", STATUS_DECIDED: "made a decision", STATUS_SUPERSEDED: "superseded a decision" };

export default async function TimelinePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return <NoWorkspace />;
  const workspaceId = membership.workspaceId;
  const project = await getActiveProject(session.user.id, workspaceId);
  if (!project) return <p className="text-sm text-muted-foreground">No accessible project is selected. <Link href="/dashboard/projects" className="text-primary underline underline-offset-4">View projects</Link> or ask a workspace admin for access.</p>;
  const projectScope = projectWorkScope(session.user.id, project.id, "view_work");
  const workspace = authorizedWorkspaceWhere(session.user.id, "read");

  const [activities, revisions, links, pullLinks] = await Promise.all([
    prisma.activity.findMany({
      where: { workspaceId, workspace, OR: [{ type: "TASK_CREATED", task: { is: projectScope } }, { type: "DOCUMENT_CREATED", document: { is: projectScope } }] },
      select: { id: true, type: true, createdAt: true, user: { select: { name: true } }, task: { select: { id: true, title: true } }, document: { select: { id: true, title: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50,
    }),
    prisma.decisionRevision.findMany({
      where: { decision: { workspaceId, workspace, ...projectScope } },
      select: { id: true, action: true, createdAt: true, actor: { select: { name: true } }, decision: { select: { id: true, title: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50,
    }),
    prisma.decisionLink.findMany({
      where: { workspaceId, decision: { workspaceId, workspace, ...projectScope }, OR: [{ task: { is: projectScope } }, { document: { is: projectScope } }] },
      select: { id: true, createdAt: true, createdBy: { select: { name: true } }, decision: { select: { id: true, title: true } }, task: { select: { id: true, title: true } }, document: { select: { id: true, title: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50,
    }),
    prisma.gitHubPullRequestLink.findMany({
      where: { workspaceId, workspace, OR: [{ task: { is: projectScope } }, { decision: { is: projectScope } }], pullRequest: { repositoryMapping: { status: "ACTIVE", connection: { status: "CONNECTED", installation: { suspendedAt: null } } } } },
      select: { id: true, createdAt: true, createdBy: { select: { name: true } }, decision: { select: { id: true, title: true } }, task: { select: { id: true, title: true } }, pullRequest: { select: { title: true, number: true, htmlUrl: true, repositoryMapping: { select: { repository: { select: { githubRepositoryId: true } } } } } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50,
    }),
  ]);

  // GitHub metadata is returned only after the current viewer's access is checked.
  const repositoryIds = [...new Set(pullLinks.map((link) => link.pullRequest.repositoryMapping.repository.githubRepositoryId))];
  const access = new Map(await Promise.all(repositoryIds.map(async (id) => {
    try { return [id, Boolean(await accessibleRepository(session.user.id, workspaceId, id))] as const; }
    catch { return [id, false] as const; }
  })));

  const entries: Entry[] = [];
  for (const event of activities) {
    const source = event.task ?? event.document;
    if (!source) continue;
    entries.push({ id: `activity:${event.id}`, at: event.createdAt, actor: person(event.user.name), action: event.task ? "created a task" : "created a document", source: source.title, href: event.task ? taskHref(source.id) : documentHref(source.id) });
  }
  for (const event of revisions) entries.push({ id: `revision:${event.id}`, at: event.createdAt, actor: person(event.actor.name), action: decisionAction[event.action] ?? "changed a decision", source: event.decision.title || "Untitled decision", href: decisionHref(event.decision.id) });
  for (const event of links) {
    const target = event.task ?? event.document;
    if (!target) continue;
    entries.push({ id: `link:${event.id}`, at: event.createdAt, actor: person(event.createdBy.name), action: "linked a decision to work", source: event.decision.title || "Untitled decision", href: decisionHref(event.decision.id), related: { title: target.title, href: event.task ? taskHref(target.id) : documentHref(target.id) } });
  }
  for (const event of pullLinks) {
    if (!access.get(event.pullRequest.repositoryMapping.repository.githubRepositoryId)) continue;
    const target = event.task ?? event.decision;
    if (!target) continue;
    entries.push({ id: `pull:${event.id}`, at: event.createdAt, actor: person(event.createdBy.name), action: "linked a pull request", source: `#${event.pullRequest.number} ${event.pullRequest.title}`, href: githubHref(event.pullRequest.htmlUrl), related: { title: target.title || "Untitled decision", href: event.task ? taskHref(target.id) : decisionHref(target.id) } });
  }
  entries.sort((a, b) => b.at.getTime() - a.at.getTime() || a.id.localeCompare(b.id));
  const visible = entries.slice(0, 50);

  return <WorkPage>
    <WorkPageHeader context={`${membership.workspace.name} / ${project.name}`} title="Context timeline" description="Follow decisions, linked work and pull requests in this project." />
    <section aria-label="Recent project context" className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3.5">
        <div>
          <h2 className="text-base font-semibold">Recent activity</h2>
          <p className="mt-0.5 text-pretty text-xs text-muted-foreground">Titles reflect the current source. Removed links and deleted work are not shown. GitHub activity requires your current repository access.</p>
        </div>
        <p className="text-xs tabular-nums text-muted-foreground">Showing up to 50 recent recorded events</p>
      </div>
      {visible.length === 0 ? <div className="mt-5 rounded-lg border border-dashed bg-background/40 p-6"><h3 className="text-sm font-medium">No recorded activity yet</h3><p className="mt-1.5 text-xs text-muted-foreground">Activity will appear here as your team creates or changes project work.</p></div> : <ol className="mt-5 border-l border-border pl-5 sm:ml-2 sm:pl-7">
        {visible.map((entry) => <li key={entry.id} className="group relative border-b border-border/70 py-4 first:pt-1 last:border-0 last:pb-1">
          <span aria-hidden="true" className="absolute -left-[25px] top-6 size-2 rounded-full bg-primary ring-4 ring-card group-first:top-3 sm:-left-[33px]" />
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><p className="text-sm"><span className="font-medium">{entry.actor}</span> <span className="text-muted-foreground">{entry.action}</span></p><time className="text-xs tabular-nums text-muted-foreground" dateTime={entry.at.toISOString()}>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(entry.at)} UTC</time></div>
          <p className="mt-1.5 break-words text-sm"><Link className="font-medium text-primary underline underline-offset-4" href={entry.href}>{entry.source}</Link>{entry.related && <> <span className="text-muted-foreground">linked to</span> <Link className="font-medium text-primary underline underline-offset-4" href={entry.related.href}>{entry.related.title}</Link></>}</p>
        </li>)}
      </ol>}
    </section>
  </WorkPage>;
}
