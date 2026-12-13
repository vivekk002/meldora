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
  if (!project) return <div className="mx-auto max-w-4xl space-y-3"><h1 className="text-2xl font-semibold">No project selected</h1><p className="text-sm text-muted-foreground">Ask an admin to add you to a project, or choose an available project.</p><Link href="/dashboard/projects" className="text-sm text-primary underline underline-offset-4">View projects</Link></div>;
  const work = projectWorkScope(session.user.id, project.id, "view_work");
  const [details, tasks, documents, decisions, activities, canCreateTasks, canCreateDocuments] = await Promise.all([
    prisma.project.findFirst({ where: { id: project.id, workspaceId: workspace.workspaceId }, select: { description: true, members: { take: 6, orderBy: { userId: "asc" }, select: { userId: true, membership: { select: { user: { select: { name: true, email: true } } } } } }, _count: { select: { members: true } } } }),
    prisma.task.findMany({ where: { workspaceId: workspace.workspaceId, ...work }, select: { id: true, title: true, status: true }, orderBy: { updatedAt: "desc" }, take: 4 }),
    prisma.document.findMany({ where: { workspaceId: workspace.workspaceId, ...work }, select: { id: true, title: true }, orderBy: { updatedAt: "desc" }, take: 4 }),
    prisma.decision.findMany({ where: { workspaceId: workspace.workspaceId, ...work }, select: { id: true, title: true, status: true }, orderBy: { updatedAt: "desc" }, take: 4 }),
    prisma.activity.findMany({ where: { workspaceId: workspace.workspaceId, OR: [{ task: { is: work } }, { document: { is: work } }] }, select: { id: true, type: true, createdAt: true, user: { select: { name: true } }, task: { select: { id: true, title: true } }, document: { select: { id: true, title: true } } }, orderBy: { createdAt: "desc" }, take: 5 }),
    canAccessProject(session.user.id, workspace.workspaceId, project.id, "manage_tasks"),
    canAccessProject(session.user.id, workspace.workspaceId, project.id, "manage_documents"),
  ]);
  const sections = [
    { title: "Tasks", icon: CheckSquare, href: "/dashboard/tasks", items: tasks.map((item) => ({ id: item.id, title: item.title, href: `/dashboard/tasks?task=${encodeURIComponent(item.id)}`, detail: item.status.toLowerCase().replaceAll("_", " ") })) },
    { title: "Documents", icon: FileText, href: "/dashboard/documents", items: documents.map((item) => ({ id: item.id, title: item.title, href: `/dashboard/documents/${encodeURIComponent(item.id)}`, detail: "" })) },
    { title: "Decisions", icon: BookOpenCheck, href: "/dashboard/decisions", items: decisions.map((item) => ({ id: item.id, title: item.title || "Untitled decision", href: `/dashboard/decisions?decision=${encodeURIComponent(item.id)}`, detail: item.status.toLowerCase() })) },
  ];
  return <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
    <header className="flex flex-wrap items-end justify-between gap-5 border-b pb-7">
      <div className="min-w-0"><p className="text-sm text-muted-foreground">{workspace.workspace.name} / Project</p><h1 className="mt-2 break-words text-3xl font-semibold sm:text-4xl">{project.name}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">{details?.description || "Bring the work, decisions and conversations for this project together."}</p></div>
      <div className="flex flex-wrap gap-2">{canCreateTasks && <Link href="/dashboard/tasks?new=1" className="inline-flex items-center rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring">New task</Link>}{canCreateDocuments && <Link href="/dashboard/documents?new=1" className="inline-flex items-center rounded-md border px-3 py-2 text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">New document</Link>}<Link href={`/dashboard/projects?project=${encodeURIComponent(project.id)}`} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"><Users className="size-4" /> Members &amp; roles</Link></div>
    </header>
    <section aria-label="Project work" className="grid gap-5 lg:grid-cols-3">{sections.map(({ title, icon: Icon, href, items }) => <div key={title} className="min-w-0 rounded-lg border bg-card p-5"><div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-medium"><Icon className="size-4 text-muted-foreground" />{title}</h2><Link href={href} className="text-sm text-primary underline-offset-4 hover:underline">View all</Link></div>{items.length ? <ul className="mt-4 divide-y">{items.map((item) => <li key={item.id}><Link href={item.href} className="flex items-center justify-between gap-3 py-3 text-sm hover:text-primary"><span className="min-w-0 break-words">{item.title}</span><span className="shrink-0 text-xs capitalize text-muted-foreground">{item.detail}</span></Link></li>)}</ul> : <p className="mt-5 text-sm text-muted-foreground">No {title.toLowerCase()} yet. <Link href={href} className="text-primary underline underline-offset-4">Open {title.toLowerCase()}</Link></p>}</div>)}</section>
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(14rem,1fr)]">
      <section><div className="flex items-center justify-between border-b pb-3"><h2 className="font-medium">Recent activity</h2><Link href="/dashboard/timeline" className="text-sm text-primary underline-offset-4 hover:underline">View timeline</Link></div>{activities.length ? <ul className="divide-y">{activities.map((item) => { const target = item.task ?? item.document; return <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm"><span><span className="font-medium">{item.user.name || "A teammate"}</span> <span className="text-muted-foreground">{item.type.toLowerCase().replaceAll("_", " ")}</span>{target && <>: <Link className="text-primary underline-offset-4 hover:underline" href={item.task ? `/dashboard/tasks?task=${encodeURIComponent(target.id)}` : `/dashboard/documents/${encodeURIComponent(target.id)}`}>{target.title}</Link></>}</span><time dateTime={item.createdAt.toISOString()} className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(item.createdAt)}</time></li>; })}</ul> : <p className="py-4 text-sm text-muted-foreground">Activity will appear here as the team works.</p>}</section>
      <section><div className="flex items-center justify-between border-b pb-3"><h2 className="font-medium">Project members <span className="text-muted-foreground">{details?._count.members ?? 0}</span></h2><Link href={`/dashboard/projects?project=${encodeURIComponent(project.id)}`} aria-label="View project members and roles" className="text-muted-foreground hover:text-foreground"><ArrowUpRight className="size-4" /></Link></div>{details?.members.length ? <ul className="divide-y">{details.members.map((member) => <li key={member.userId} className="truncate py-3 text-sm">{member.membership.user.name || member.membership.user.email}</li>)}</ul> : <p className="py-4 text-sm text-muted-foreground">No members listed yet.</p>}<p className="mt-3 text-xs leading-5 text-muted-foreground">Workspace admins also have access, even if not listed.</p></section>
    </div>
  </div>;
}
