import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { prisma } from "@/lib/prisma";
import { canAccessProject } from "@/lib/project-authorization";
import NoWorkspace from "@/components/dashboard/no-workspace";

export default async function ProjectOverview() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return <NoWorkspace />;
  const project = await getActiveProject(session.user.id, workspace.workspaceId);
  if (!project) return <div className="w-full max-w-4xl space-y-3"><h1 className="text-2xl font-semibold">No project selected</h1><p className="text-sm text-muted-foreground">Ask an admin to add you to a project, or choose an available project.</p><Link href="/dashboard/projects" className="text-sm text-primary underline underline-offset-4">View projects</Link></div>;
  const work = projectWorkScope(session.user.id, project.id, "view_work");
  const [details, tasks, documents, decisions, activities, taskCount, documentCount, decisionCount, repoCount, canCreateTasks, canCreateDocuments] = await Promise.all([
    prisma.project.findFirst({ where: { id: project.id, workspaceId: workspace.workspaceId }, select: { description: true, members: { take: 5, orderBy: { userId: "asc" }, select: { userId: true, membership: { select: { user: { select: { name: true, email: true } } } } } }, _count: { select: { members: true } } } }),
    prisma.task.findMany({ where: { workspaceId: workspace.workspaceId, ...work }, select: { id: true, title: true, status: true }, orderBy: { updatedAt: "desc" }, take: 4 }),
    prisma.document.findMany({ where: { workspaceId: workspace.workspaceId, ...work }, select: { id: true, title: true }, orderBy: { updatedAt: "desc" }, take: 4 }),
    prisma.decision.findMany({ where: { workspaceId: workspace.workspaceId, ...work }, select: { id: true, title: true, status: true }, orderBy: { updatedAt: "desc" }, take: 4 }),
    prisma.activity.findMany({ where: { workspaceId: workspace.workspaceId, OR: [{ task: { is: work } }, { document: { is: work } }] }, select: { id: true, type: true, createdAt: true, user: { select: { name: true } }, task: { select: { id: true, title: true } }, document: { select: { id: true, title: true } } }, orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.task.count({ where: { workspaceId: workspace.workspaceId, ...work } }),
    prisma.document.count({ where: { workspaceId: workspace.workspaceId, ...work } }),
    prisma.decision.count({ where: { workspaceId: workspace.workspaceId, ...work } }),
    prisma.projectGitHubRepository.count({ where: { projectId: project.id, workspaceId: workspace.workspaceId, repositoryMapping: { status: "ACTIVE" } } }),
    canAccessProject(session.user.id, workspace.workspaceId, project.id, "manage_tasks"),
    canAccessProject(session.user.id, workspace.workspaceId, project.id, "manage_documents"),
  ]);
  const memberCount = details?._count.members ?? 0;
  const hiddenMembers = Math.max(0, memberCount - (details?.members.length ?? 0));
  const snapshot = [
    { title: "Tasks", count: taskCount, href: "/dashboard/tasks", color: "text-[#315f43] dark:text-[#bfe98d]" },
    { title: "Documents", count: documentCount, href: "/dashboard/documents", color: "text-[#286477] dark:text-[#9cbec5]" },
    { title: "Decisions", count: decisionCount, href: "/dashboard/decisions", color: "text-[#8a5134] dark:text-[#d5b89d]" },
    { title: "GitHub repos", count: repoCount, href: "/dashboard/project/github", color: "text-foreground" },
  ];
  const panel = "min-w-0 rounded-[14px] border border-border dark:border-[#34443a] bg-card dark:bg-[#1b2923] p-5 sm:p-6";
  const sectionLink = "inline-flex items-center gap-1 text-xs font-medium text-primary dark:text-[#c7e9a8] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c5ee8c]";
  return <div className="flex w-full max-w-7xl min-w-0 flex-col gap-5 text-foreground dark:text-[#edf5e9] lg:gap-6">
    <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground dark:text-[#a8bcb0]">{workspace.workspace.name} / Project overview</p>
        <h1 className="mt-3 break-words text-balance text-2xl font-semibold tracking-tight sm:text-[2rem]">{project.name}</h1>
        <p className="mt-1 max-w-2xl text-pretty text-sm text-muted-foreground dark:text-[#a8bcb0]">Project overview</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
        {canCreateTasks && <Button asChild className="bg-primary text-primary-foreground hover:bg-primary/90 dark:bg-[#c5ee8c] dark:text-[#17271c] dark:hover:bg-[#d1f4a1] focus-visible:ring-[#c5ee8c]"><Link href="/dashboard/tasks?new=1"><Plus /> New task</Link></Button>}
        {canCreateDocuments && <Button asChild variant="outline" className="border-border bg-card text-foreground hover:bg-accent hover:text-accent-foreground dark:border-[#3b5145] dark:bg-[#23352d] dark:text-[#e5eee7] dark:hover:bg-[#31483a] dark:hover:text-white"><Link href="/dashboard/documents?new=1">New document</Link></Button>}
        <Button asChild variant="outline" className="border-border bg-card text-foreground hover:bg-accent hover:text-accent-foreground dark:border-[#3b5145] dark:bg-[#23352d] dark:text-[#e5eee7] dark:hover:bg-[#31483a] dark:hover:text-white"><Link href={`/dashboard/projects?project=${encodeURIComponent(project.id)}`}><Users /> Members &amp; roles</Link></Button>
      </div>
    </header>
    <section aria-label="About this project" className="flex items-start gap-3 rounded-[14px] border border-[#cbdcc9] bg-[#e8f0e4] dark:border-[#355344] dark:bg-[#20372b] p-5 sm:p-6">
      <span aria-hidden="true" className="mt-1.5 size-3 shrink-0 rounded-full bg-[#588763] dark:bg-[#b9ed8c]" />
      <div><h2 className="text-lg font-semibold">Your project workspace</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground dark:text-[#b7c9bb]">{details?.description || "Bring the work, decisions and conversations for this project together."}</p></div>
    </section>
    <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.78fr)_minmax(260px,1fr)]">
      <section className={panel} aria-labelledby="recent-tasks-heading">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border dark:border-[#35463c] pb-5">
          <div><p className="text-xs font-medium text-muted-foreground dark:text-[#a5c2ae]">Tasks</p><h2 id="recent-tasks-heading" className="mt-2 text-xl font-semibold">What&apos;s moving</h2></div>
          <Link href="/dashboard/tasks" className={sectionLink}>View tasks <ArrowUpRight className="size-3.5" /></Link>
        </div>
        {tasks.length ? <ul className="divide-y divide-border dark:divide-[#35463c]">{tasks.map((task) => <li key={task.id}><Link href={`/dashboard/tasks?task=${encodeURIComponent(task.id)}`} className="group flex min-h-17 items-center gap-3 py-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#c5ee8c]"><span aria-hidden="true" className="size-[18px] shrink-0 rounded-[5px] border border-[#8ba993] bg-[#edf3e9] dark:border-[#668674] dark:bg-[#253c30]" /><span className="min-w-0 flex-1 break-words font-medium text-foreground group-hover:text-primary dark:text-[#e8efe8] dark:group-hover:text-[#c7e9a8]">{task.title}</span><span className="shrink-0 rounded-md bg-accent px-2.5 py-1.5 text-xs capitalize text-accent-foreground dark:bg-[#31483a] dark:text-[#d2e3cd]">{task.status.toLowerCase().replaceAll("_", " ")}</span></Link></li>)}</ul> : <p className="py-5 text-sm text-muted-foreground dark:text-[#b7c9bb]">No tasks yet. <Link href="/dashboard/tasks" className={sectionLink}>Open tasks <ArrowUpRight className="size-3.5" /></Link></p>}
      </section>
      <section className={panel} aria-labelledby="snapshot-heading">
        <p className="text-xs font-medium text-muted-foreground dark:text-[#a5c2ae]">Snapshot</p><h2 id="snapshot-heading" className="mt-2 text-xl font-semibold">At a glance</h2>
        <ul className="mt-4 divide-y divide-border dark:divide-[#35463c]">{snapshot.map((item) => <li key={item.title}><Link href={item.href} className="group flex min-h-20 items-center gap-5 py-3 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#c5ee8c]"><span className={`min-w-12 text-[1.7rem] font-semibold tabular-nums ${item.color}`}>{item.count}</span><span className="flex-1 text-sm font-medium text-foreground group-hover:text-primary dark:text-[#e2eae2] dark:group-hover:text-white">{item.title}</span><ArrowUpRight aria-hidden="true" className="size-4 text-muted-foreground dark:text-[#a6baac]" /></Link></li>)}</ul>
      </section>
    </div>
    <section className={panel} aria-labelledby="activity-heading">
      <div className="flex items-center justify-between gap-3"><h2 id="activity-heading" className="text-base font-semibold">Recent activity</h2><Link href="/dashboard/timeline" className={sectionLink}>View timeline <ArrowUpRight className="size-3.5" /></Link></div>
      {activities.length ? <ul className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{activities.map((item) => { const target = item.task ?? item.document; const name = item.user.name || "A teammate"; return <li key={item.id} className="flex min-w-0 gap-3 text-sm"><span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#5f866b] text-xs font-semibold text-white">{name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span><div className="min-w-0"><p className="break-words"><span className="font-medium">{name}</span> <span className="text-muted-foreground dark:text-[#b7c9bb]">{item.type.toLowerCase().replaceAll("_", " ")}</span>{target && <>: <Link className="text-primary dark:text-[#c7e9a8] underline-offset-4 hover:underline" href={item.task ? `/dashboard/tasks?task=${encodeURIComponent(target.id)}` : `/dashboard/documents/${encodeURIComponent(target.id)}`}>{target.title}</Link></>}</p><time dateTime={item.createdAt.toISOString()} className="mt-1 block text-xs text-muted-foreground dark:text-[#a8bcb0]">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(item.createdAt)}</time></div></li> })}</ul> : <p className="mt-4 text-sm text-muted-foreground dark:text-[#b7c9bb]">Activity will appear here as the team works.</p>}
    </section>
    <div className="grid gap-5 lg:grid-cols-3">
      {[{ title: "Recent documents", href: "/dashboard/documents", items: documents.map((item) => ({ id: item.id, title: item.title, href: `/dashboard/documents/${encodeURIComponent(item.id)}` })) }, { title: "Recent decisions", href: "/dashboard/decisions", items: decisions.map((item) => ({ id: item.id, title: item.title || "Untitled decision", href: `/dashboard/decisions?decision=${encodeURIComponent(item.id)}` })) }].map((section) => <section key={section.title} className={panel}><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{section.title}</h2><Link href={section.href} className={sectionLink}>View all <ArrowUpRight className="size-3.5" /></Link></div>{section.items.length ? <ul className="mt-3 divide-y divide-border dark:divide-[#35463c]">{section.items.map((item) => <li key={item.id}><Link href={item.href} className="block break-words py-2.5 text-sm text-foreground hover:text-primary dark:text-[#d4e2d6] dark:hover:text-[#c7e9a8] focus-visible:outline-2 focus-visible:outline-[#c5ee8c]">{item.title}</Link></li>)}</ul> : <p className="mt-4 text-sm text-muted-foreground dark:text-[#b7c9bb]">Nothing here yet.</p>}</section>)}
      <section className={panel}><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Project members <span className="ml-1 text-xs font-normal text-muted-foreground dark:text-[#b7c9bb]">{memberCount}</span></h2><Link href={`/dashboard/projects?project=${encodeURIComponent(project.id)}`} aria-label="View project members and roles" className={sectionLink}><ArrowUpRight className="size-4" /></Link></div>{details?.members.length ? <ul className="mt-3 divide-y divide-border dark:divide-[#35463c]">{details.members.map((member) => <li key={member.userId} className="truncate py-2.5 text-sm text-foreground dark:text-[#d4e2d6]">{member.membership.user.name || member.membership.user.email}</li>)}</ul> : <p className="mt-4 text-sm text-muted-foreground dark:text-[#b7c9bb]">No members listed yet.</p>}{hiddenMembers > 0 && <Link href={`/dashboard/projects?project=${encodeURIComponent(project.id)}`} className={`mt-3 ${sectionLink}`}>See {hiddenMembers} more</Link>}<p className="mt-4 text-xs leading-5 text-muted-foreground dark:text-[#a8bcb0]">Workspace admins also have access, even if not listed.</p></section>
    </div>
  </div>;
}
