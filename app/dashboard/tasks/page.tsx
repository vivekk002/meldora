import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import TasksClient from "@/components/tasks/tasks-client";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { hasWorkspaceCapability, workspaceResourceScope } from "@/lib/workspace-authorization";
import { Priority, TaskStatus } from "@prisma/client";

interface TasksPageProps {
  searchParams: Promise<{ task?: string | string[]; page?: string; priority?: string; status?: string }>;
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

  const membership = await getActiveWorkspace(session.user.id);

  if (!membership) {
    return <NoWorkspace />;
  }

  const tasks = await prisma.task.findMany({
    where: { workspaceId: membership.workspaceId, ...workspaceResourceScope(session.user.id, "read"), ...(priority !== "all" ? { priority } : {}), ...(status !== "all" ? { status } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: page * 50,
    take: 51,
    include: { creator: { select: { name: true } } },
  });

  const selected = taskParam && !tasks.slice(0, 50).some((task) => task.id === taskParam) ? await prisma.task.findFirst({ where: { id: taskParam, workspaceId: membership.workspaceId, ...workspaceResourceScope(session.user.id, "read") }, include: { creator: { select: { name: true } } } }) : null;
  const serialized = [...tasks.slice(0, 50), ...(selected ? [selected] : [])].map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    creator: { name: t.creator.name },
  }));

  return <TasksClient initialTasks={serialized} selectedTaskId={taskParam} canWrite={hasWorkspaceCapability(membership.role, "write")} page={page} hasMore={tasks.length > 50} initialPriority={priority} initialStatus={status} />;
}
