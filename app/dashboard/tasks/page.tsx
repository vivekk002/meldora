import { assigneeFilter, eligibleMembers, taskPeople } from "@/lib/task-assignees";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import TasksClient from "@/components/tasks/tasks-client";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { canAccessProject } from "@/lib/project-authorization";
import Link from "next/link";
import { WorkPage, WorkPageHeader } from "@/components/dashboard/work-page";
import { getWorkLinkContext } from "@/lib/work-link-context";
import { WorkContextSwitch } from "@/components/dashboard/work-context-switch";
import { Priority, TaskStatus } from "@prisma/client";

interface TasksPageProps {
  searchParams: Promise<{ task?: string | string[]; page?: string; assignee?: string; priority?: string; status?: string; new?: string }>;
}

export default async function TasksPage({ searchParams }: TasksPageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const params = await searchParams;
  const taskParam = Array.isArray(params.task) ? params.task[0] : params.task;
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Math.min(Number(params.page), 1000) : 0;
  const priority = Object.values(Priority).includes(params.priority as Priority) ? params.priority as Priority : "all";
  const status = Object.values(TaskStatus).includes(params.status as TaskStatus) ? params.status as TaskStatus : "all";

  const target = taskParam ? await getWorkLinkContext(session.user.id, "task", taskParam) : null;
  if (taskParam && !target) notFound();
  const membership = await getActiveWorkspace(session.user.id);

  if (!membership) {
    return <NoWorkspace />;
  }

  const project = await getActiveProject(session.user.id, membership.workspaceId);
  if (taskParam && target && (target.workspaceId !== membership.workspaceId || target.projectId !== project?.id)) return <WorkContextSwitch kind="task" id={taskParam} />;
  if (!project) return <WorkPage className="max-w-4xl"><WorkPageHeader title="Tasks" description="Tasks are organized by project." /><p className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">Choose an accessible project in <Link href="/dashboard/projects" className="text-primary underline underline-offset-4">Projects</Link> before working with tasks.</p></WorkPage>;
  const [canWrite, canManageDecisions, canManageDocuments] = await Promise.all([
    canAccessProject(session.user.id, membership.workspaceId, project.id, "manage_tasks"),
    canAccessProject(session.user.id, membership.workspaceId, project.id, "manage_decisions"),
    canAccessProject(session.user.id, membership.workspaceId, project.id, "manage_documents"),
  ]);

  const people = await prisma.workspaceMember.findMany({
    where: { ...eligibleMembers(membership.workspaceId, project.id), workspace: { members: { some: { userId: session.user.id } } } },
    select: { user: { select: { id: true, name: true, email: true } } }, orderBy: { joinedAt: "asc" },
  });
  const members = people.map(({ user }) => ({ id: user.id, label: user.name || user.email }));
  const assignee = typeof params.assignee === "string" && (["me", "unassigned"].includes(params.assignee) || members.some(m => m.id === params.assignee)) ? params.assignee : "all";
  const taskInclude = {
    ...taskPeople,
    _count: {
      select: {
        decisionLinks: true,
        documentLinks: true,
        githubPullRequestLinks: true,
        issueLinks: true,
        githubDeploymentLinks: true,
      },
    },
  };
  const tasks = await prisma.task.findMany({
    where: { workspaceId: membership.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work"), ...assigneeFilter(assignee, session.user.id), ...(priority !== "all" ? { priority } : {}), ...(status !== "all" ? { status } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: page * 50,
    take: 51,
    include: taskInclude,
  });

  const selected = taskParam && !tasks.slice(0, 50).some((task) => task.id === taskParam) ? await prisma.task.findFirst({ where: { id: taskParam, workspaceId: membership.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") }, include: taskInclude }) : null;
  const serialized = [...tasks.slice(0, 50), ...(selected ? [selected] : [])].map((t) => ({
    id: t.id,
    version: t.version, assignees: t.assignees,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    creator: { name: t.creator.name },
    linkedCounts: {
      decisions: t._count.decisionLinks,
      documents: t._count.documentLinks,
      pulls: t._count.githubPullRequestLinks,
      issues: t._count.issueLinks,
      deployments: t._count.githubDeploymentLinks,
    },
  }));

  return <TasksClient key={project.id} workspaceId={membership.workspaceId} members={members} viewerId={session.user.id} assignee={assignee} context={`${membership.workspace.name} / ${project.name}`} initialTasks={serialized} selectedTaskId={taskParam} canWrite={canWrite} canManageDecisions={canManageDecisions} canManageDocuments={canManageDocuments} initialCreate={canWrite && params.new === "1"} page={page} hasMore={tasks.length > 50} initialPriority={priority} initialStatus={status} />;
}
