import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import TasksClient from "@/components/tasks/tasks-client";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { hasWorkspaceCapability, workspaceResourceScope } from "@/lib/workspace-authorization";

interface TasksPageProps {
  searchParams: Promise<{ task?: string | string[] }>;
}

export default async function TasksPage({ searchParams }: TasksPageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const params = await searchParams;
  const taskParam = Array.isArray(params.task) ? params.task[0] : params.task;

  const membership = await getActiveWorkspace(session.user.id);

  if (!membership) {
    return <NoWorkspace />;
  }

  const tasks = await prisma.task.findMany({
    where: { workspaceId: membership.workspaceId, ...workspaceResourceScope(session.user.id, "read") },
    orderBy: { createdAt: "desc" },
    include: { creator: { select: { name: true } } },
  });

  const serialized = tasks.map((t) => ({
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

  return <TasksClient initialTasks={serialized} selectedTaskId={taskParam} canWrite={hasWorkspaceCapability(membership.role, "write")} />;
}
