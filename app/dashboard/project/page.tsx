import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, CheckSquare, FileText, BookOpenCheck, Users } from "lucide-react";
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
  const [details, tasks, documents, decisions, activities, taskCount, documentCount, decisionCount, canCreateTasks, canCreateDocuments] = await Promise.all([
    prisma.project.findFirst({ where: { id: project.id, workspaceId: workspace.workspaceId }, select: { description: true, members: { take: 5, orderBy: { userId: "asc" }, select: { userId: true, membership: { select: { user: { select: { name: true, email: true } } } } } }, _count: { select: { members: true } } } }),
    prisma.task.findMany({ where: { workspaceId: workspace.workspaceId, ...work }, select: { id: true, title: true, status: true }, orderBy: { updatedAt: "desc" }, take: 4 }),
    prisma.document.findMany({ where: { workspaceId: workspace.workspaceId, ...work }, select: { id: true, title: true }, orderBy: { updatedAt: "desc" }, take: 4 }),
    prisma.decision.findMany({ where: { workspaceId: workspace.workspaceId, ...work }, select: { id: true, title: true, status: true }, orderBy: { updatedAt: "desc" }, take: 4 }),
    prisma.activity.findMany({ where: { workspaceId: workspace.workspaceId, OR: [{ task: { is: work } }, { document: { is: work } }] }, select: { id: true, type: true, createdAt: true, user: { select: { name: true } }, task: { select: { id: true, title: true } }, document: { select: { id: true, title: true } } }, orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.task.count({ where: { workspaceId: workspace.workspaceId, ...work } }),
    prisma.document.count({ where: { workspaceId: workspace.workspaceId, ...work } }),
    prisma.decision.count({ where: { workspaceId: workspace.workspaceId, ...work } }),
    canAccessProject(session.user.id, workspace.workspaceId, project.id, "manage_tasks"),
    canAccessProject(session.user.id, workspace.workspaceId, project.id, "manage_documents"),
  ]);
  const sections = [
    { title: "Tasks", count: taskCount, icon: CheckSquare, href: "/dashboard/tasks", items: tasks.map((item) => ({ id: item.id, title: item.title, href: `/dashboard/tasks?task=${encodeURIComponent(item.id)}`, detail: item.status.toLowerCase().replaceAll("_", " ") })) },
    { title: "Documents", count: documentCount, icon: FileText, href: "/dashboard/documents", items: documents.map((item) => ({ id: item.id, title: item.title, href: `/dashboard/documents/${encodeURIComponent(item.id)}`, detail: "" })) },
    { title: "Decisions", count: decisionCount, icon: BookOpenCheck, href: "/dashboard/decisions", items: decisions.map((item) => ({ id: item.id, title: item.title || "Untitled decision", href: `/dashboard/decisions?decision=${encodeURIComponent(item.id)}`, detail: item.status.toLowerCase() })) },
  ];
  const memberCount = details?._count.members ?? 0;
  const hiddenMembers = Math.max(0, memberCount - (details?.members.length ?? 0));
  return <div className="flex w-full max-w-7xl min-w-0 flex-col gap-5 lg:gap-6">
    <header className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">{workspace.workspace.name} / Project overview</p>
        <h1 className="mt-0.5 break-words text-balance text-2xl font-semibold tracking-tight text-foreground">{project.name}</h1>
        <p className="mt-1 max-w-2xl text-pretty text-sm text-muted-foreground">{details?.description || "Bring the work, decisions and conversations for this project together."}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
        {canCreateTasks && <Link href="/dashboard/tasks?new=1" className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring">New task</Link>}
        {canCreateDocuments && <Link href="/dashboard/documents?new=1" className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">New document</Link>}
        <Link href={`/dashboard/projects?project=${encodeURIComponent(project.id)}`} className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"><Users className="size-4" /> Members &amp; roles</Link>
      </div>
    </header>
    <section aria-label="Project work" className="grid items-stretch gap-4 lg:grid-cols-3">
      {sections.map(({ title, count, icon: Icon, href, items }) => (
        <div key={title} className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                {title}
                <span className="text-xs font-normal tabular-nums text-muted-foreground">{count}</span>
              </h2>
              <Link href={href} className="text-xs font-medium text-primary underline-offset-4 hover:underline">View all</Link>
            </div>
            {items.length ? (
              <ul className="divide-y divide-border/70">
                {items.map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-primary last:pb-0">
                      <span className="min-w-0 truncate">{item.title}</span>
                      {item.detail && <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">{item.detail}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3.5 rounded-lg border border-dashed border-border p-3.5 text-xs text-muted-foreground">No {title.toLowerCase()} yet. <Link href={href} className="text-primary underline underline-offset-4">Open {title.toLowerCase()}</Link></p>
            )}
          </div>
        </div>
      ))}
    </section>
    <div className="grid min-w-0 gap-5 lg:gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,1fr)] xl:items-start">
      <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <h2 className="text-base font-semibold">Recent activity</h2>
          <Link href="/dashboard/timeline" className="text-xs font-medium text-primary underline-offset-4 hover:underline">View timeline</Link>
        </div>
        {activities.length ? (
          <ul className="divide-y divide-border/70">
            {activities.map((item) => {
              const target = item.task ?? item.document;
              return (
                <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm last:pb-0">
                  <span className="min-w-0">
                    <span className="font-medium">{item.user.name || "A teammate"}</span>{" "}
                    <span className="text-muted-foreground">{item.type.toLowerCase().replaceAll("_", " ")}</span>
                    {target && <>: <Link className="text-primary underline-offset-4 hover:underline" href={item.task ? `/dashboard/tasks?task=${encodeURIComponent(target.id)}` : `/dashboard/documents/${encodeURIComponent(target.id)}`}>{target.title}</Link></>}
                  </span>
                  <time dateTime={item.createdAt.toISOString()} className="text-xs tabular-nums text-muted-foreground">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(item.createdAt)}</time>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3.5 rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">Activity will appear here as the team works.</p>
        )}
      </section>
      <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5 xl:sticky xl:top-20">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-base font-semibold">Project members <span className="ml-1 text-xs font-normal tabular-nums text-muted-foreground">{memberCount}</span></h2>
          <Link href={`/dashboard/projects?project=${encodeURIComponent(project.id)}`} aria-label="View project members and roles" className="text-muted-foreground hover:text-foreground"><ArrowUpRight className="size-4" /></Link>
        </div>
        {details?.members.length ? (
          <ul className="divide-y divide-border/70">
            {details.members.map((member) => <li key={member.userId} className="truncate py-2.5 text-sm last:pb-0">{member.membership.user.name || member.membership.user.email}</li>)}
          </ul>
        ) : (
          <p className="mt-3.5 rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">No members listed yet.</p>
        )}
        {hiddenMembers > 0 && <div className="mt-3.5 border-t border-border/70 pt-3"><Link href={`/dashboard/projects?project=${encodeURIComponent(project.id)}`} className="inline-flex min-h-8 items-center text-xs font-medium tabular-nums text-primary underline-offset-4 hover:underline">See {hiddenMembers} more</Link></div>}
        <p className="mt-3 text-xs leading-5 text-muted-foreground">Workspace admins also have access, even if not listed.</p>
      </section>
    </div>
  </div>;
}
