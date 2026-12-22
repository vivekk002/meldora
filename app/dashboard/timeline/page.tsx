import { timelineQuery, timelineTypes } from "@/lib/timeline";
import { Button } from "@/components/ui/button";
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
const decisionAction: Record<string, string> = { REVIEWED: "reviewed a decision", CREATED: "created a decision", UPDATED: "updated a decision", STATUS_DECIDED: "made a decision", STATUS_SUPERSEDED: "superseded a decision" };

export default async function TimelinePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return <NoWorkspace />;
  const workspaceId = membership.workspaceId;
  const project = await getActiveProject(session.user.id, workspaceId);
  if (!project) return <p className="text-sm text-muted-foreground">No accessible project is selected. <Link href="/dashboard/projects" className="text-primary underline underline-offset-4">View projects</Link> or ask a workspace admin for access.</p>;
  const projectScope = projectWorkScope(session.user.id, project.id, "view_work");
  const workspace = authorizedWorkspaceWhere(session.user.id, "read");

  const query = timelineQuery(await searchParams);
  const { type, dir, pageSize, windowFor, newer, paged } = query;
  const show = (kind: string) => !query.invalid && (type === "all" || type === kind);
  const orderBy = [{ createdAt: dir }, { id: dir }];
  const take = pageSize + 1;
  const githubScope = { workspaceId, workspace, OR: [{ task: { is: projectScope } }, { decision: { is: projectScope } }] };
  // Check repository visibility before applying a page limit so hidden rows cannot mask older activity.
  const repositories = show("github") ? await prisma.workspaceGitHubRepository.findMany({
    where: { workspaceId, status: "ACTIVE", connection: { status: "CONNECTED", installation: { suspendedAt: null } },
      OR: [{ pullRequests: { some: { links: { some: githubScope } } } }, { taskIssues: { some: { task: { is: projectScope } } } }] },
    select: { id: true, repository: { select: { githubRepositoryId: true } } },
  }) : [];
  const allowed = new Map<string, string>();
  const checks = await Promise.all(repositories.map(async repo => {
    try {
      const result = await accessibleRepository(session.user.id, workspaceId, repo.repository.githubRepositoryId);
      if (result?.mapping.id === repo.id) allowed.set(repo.id, result.repository.full_name);
      return true;
    } catch { return false; }
  }));
  const unavailable = checks.includes(false);
  const mappingIds = [...allowed.keys()];
  const [activities, revisions, links, pullLinks, issues] = await Promise.all([
    prisma.activity.findMany({
      where: { workspaceId, workspace, ...windowFor("activity"), OR: [
        ...(show("tasks") ? [{ task: { is: projectScope } }] : []),
        ...(show("documents") ? [{ document: { is: projectScope } }] : []),
      ] },
      select: { id: true, type: true, createdAt: true, user: { select: { name: true } }, task: { select: { id: true, title: true } }, document: { select: { id: true, title: true } } },
      orderBy, take: show("tasks") || show("documents") ? take : 0,
    }),
    prisma.decisionRevision.findMany({
      where: { ...windowFor("revision"), decision: { workspaceId, workspace, ...projectScope } },
      select: { id: true, action: true, createdAt: true, actor: { select: { name: true } }, decision: { select: { id: true, title: true } } },
      orderBy, take: show("decisions") ? take : 0,
    }),
    prisma.decisionLink.findMany({
      where: { ...windowFor("link"), workspaceId, decision: { workspaceId, workspace, ...projectScope }, OR: [{ task: { is: projectScope } }, { document: { is: projectScope } }] },
      select: { id: true, createdAt: true, createdBy: { select: { name: true } }, decision: { select: { id: true, title: true } }, task: { select: { id: true, title: true } }, document: { select: { id: true, title: true } } },
      orderBy, take: show("links") ? take : 0,
    }),
    prisma.gitHubPullRequestLink.findMany({
      where: { ...githubScope, ...windowFor("pull"), pullRequest: { repositoryMappingId: { in: mappingIds }, repositoryMapping: { status: "ACTIVE" } } },
      select: { id: true, createdAt: true, createdBy: { select: { name: true } }, decision: { select: { id: true, title: true } }, task: { select: { id: true, title: true } }, pullRequest: { select: { title: true, number: true, repositoryMappingId: true, htmlUrl: true } } },
      orderBy, take: show("github") ? take : 0,
    }),
    prisma.taskIssueLink.findMany({
      where: { ...windowFor("issue"), workspaceId, task: { is: projectScope }, repositoryMappingId: { in: mappingIds }, repositoryMapping: { status: "ACTIVE" } },
      select: { id: true, createdAt: true, repositoryMappingId: true, number: true, task: { select: { id: true, title: true } } },
      orderBy, take,
    }),
  ]);

  const entries: Entry[] = [];
  for (const event of activities) {
    const source = event.task ?? event.document;
    if (!source) continue;
    entries.push({ id: `activity:${event.id}`, at: event.createdAt, actor: person(event.user.name), action: ({ TASK_CREATED: "created a task", TASK_UPDATED: "updated a task", TASK_COMPLETED: "completed a task", DOCUMENT_CREATED: "created a document", DOCUMENT_UPDATED: "edited a document", COMMENT_ADDED: "commented on a document" } as Record<string, string>)[event.type] ?? "updated work", source: source.title, href: event.task ? taskHref(source.id) : documentHref(source.id) });
  }
  for (const event of revisions) entries.push({ id: `revision:${event.id}`, at: event.createdAt, actor: person(event.actor.name), action: decisionAction[event.action] ?? "changed a decision", source: event.decision.title || "Untitled decision", href: decisionHref(event.decision.id) });
  for (const event of links) {
    const target = event.task ?? event.document;
    if (!target) continue;
    entries.push({ id: `link:${event.id}`, at: event.createdAt, actor: person(event.createdBy.name), action: "linked a decision to work", source: event.decision.title || "Untitled decision", href: decisionHref(event.decision.id), related: { title: target.title, href: event.task ? taskHref(target.id) : documentHref(target.id) } });
  }
  for (const event of pullLinks) {
    if (!allowed.has(event.pullRequest.repositoryMappingId)) continue;
    const target = event.task ?? event.decision;
    if (!target) continue;
    entries.push({ id: `pull:${event.id}`, at: event.createdAt, actor: person(event.createdBy.name), action: "linked a pull request", source: `#${event.pullRequest.number} ${event.pullRequest.title}`, href: githubHref(event.pullRequest.htmlUrl), related: { title: target.title || "Untitled decision", href: event.task ? taskHref(target.id) : decisionHref(target.id) } });
  }
  for (const event of issues) {
    const repo = allowed.get(event.repositoryMappingId);
    if (repo) entries.push({ id: "issue:" + event.id, at: event.createdAt, actor: "GitHub issue", action: "linked to a task",
      source: repo + " #" + event.number, href: githubHref(`https://github.com/${repo}/issues/${event.number}`),
      related: { title: event.task.title, href: taskHref(event.task.id) } });
  }
  entries.sort((a,b) => b.at.getTime() - a.at.getTime() || (a.id < b.id ? 1 : -1));
  const visible = newer ? entries.slice(-pageSize) : entries.slice(0, pageSize);
  const more = entries.length > pageSize;

  return <WorkPage>
    <WorkPageHeader context={`${membership.workspace.name} / ${project.name}`} title="Context timeline" description="Follow decisions, linked work and pull requests in this project." />
    <form className="flex flex-wrap items-end gap-3 text-sm" action="/dashboard/timeline">
      <label>Activity<select className="mt-1 block h-10 rounded-md border bg-background px-2" name="type" defaultValue={type}>{Object.entries(timelineTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>From (UTC)<input type="date" name="from" defaultValue={query.from} className="mt-1 block h-10 rounded-md border bg-background px-2" /></label>
      <label>Through (UTC)<input type="date" name="to" defaultValue={query.to} className="mt-1 block h-10 rounded-md border bg-background px-2" /></label>
      <Button>Apply filters</Button><Link href="/dashboard/timeline" className="py-2 underline">Clear</Link>
    </form>
    {query.invalid && <p role="alert">Choose valid dates with the start on or before the end.</p>}
    {unavailable && <p role="status">Some GitHub activity could not be verified.</p>}
    <section aria-label="Recent project context" className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3.5">
        <div>
          <h2 className="text-base font-semibold">Project activity</h2>
          <p className="mt-0.5 text-pretty text-xs text-muted-foreground">Titles reflect the current source. Removed links and deleted work are not shown. GitHub activity requires your current repository access.</p>
        </div>
        <p className="text-xs tabular-nums text-muted-foreground">{visible.length} events</p>
      </div>
      {visible.length === 0 ? <div className="mt-5 rounded-lg border border-dashed bg-background/40 p-6"><h3 className="text-sm font-medium">No matching activity</h3><p className="mt-1.5 text-xs text-muted-foreground">Activity will appear here as your team creates or changes project work.</p></div> : <ol className="mt-5 border-l border-border pl-5 sm:ml-2 sm:pl-7">
        {visible.map((entry) => <li key={entry.id} className="group relative border-b border-border/70 py-4 first:pt-1 last:border-0 last:pb-1">
          <span aria-hidden="true" className="absolute -left-[25px] top-6 size-2 rounded-full bg-primary ring-4 ring-card group-first:top-3 sm:-left-[33px]" />
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><p className="text-sm"><span className="font-medium">{entry.actor}</span> <span className="text-muted-foreground">{entry.action}</span></p><time className="text-xs tabular-nums text-muted-foreground" dateTime={entry.at.toISOString()}>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(entry.at)} UTC</time></div>
          <p className="mt-1.5 break-words text-sm"><Link className="font-medium text-primary underline underline-offset-4" href={entry.href}>{entry.source}</Link>{entry.related && <> <span className="text-muted-foreground">linked to</span> <Link className="font-medium text-primary underline underline-offset-4" href={entry.related.href}>{entry.related.title}</Link></>}</p>
        </li>)}
      </ol>}
    </section>
    {visible.length > 0 && (paged || more) && <nav aria-label="Timeline pages" className="flex justify-between">
      {(newer ? more : paged) && <Button asChild variant="outline"><Link href={query.href(visible[0], "after")}>Newer</Link></Button>}
      {(newer ? paged : more) && <Button asChild variant="outline" className="ml-auto"><Link href={query.href(visible[visible.length - 1], "before")}>Older</Link></Button>}
    </nav>}
  </WorkPage>;
}
