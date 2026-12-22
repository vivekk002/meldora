import "server-only";
import type { Prisma } from "@prisma/client";
import { notifyWorkspace } from "./app-notifications";

export class InvalidAssignee extends Error {}

export const taskPeople = {
  creator: { select: { name: true } },
  assignees: { select: { userId: true, user: { select: { name: true } } }, orderBy: { userId: "asc" } },
} satisfies Prisma.TaskInclude;

export function eligibleMembers(workspaceId: string, projectId: string) {
  return { workspaceId, OR: [
    { role: "ADMIN" as const },
    { projectMemberships: { some: { projectId, role: { permissions: { has: "view_work" } } } } },
  ] };
}

export function assigneeFilter(value: string, viewerId: string) {
  if (value === "all") return {};
  if (value === "unassigned") return { assignees: { none: {} } };
  return { assignees: { some: { userId: value === "me" ? viewerId : value } } };
}

export async function setTaskAssignees(tx: Prisma.TransactionClient, workspaceId: string, projectId: string, taskId: string, actorId: string, ids: string[]) {
  if (ids.length) {
    const count = await tx.workspaceMember.count({ where: { ...eligibleMembers(workspaceId, projectId), userId: { in: ids } } });
    if (count !== ids.length) throw new InvalidAssignee("Select current members with access to this project.");
  }
  const previous = await tx.taskAssignee.findMany({ where: { taskId }, select: { userId: true } });
  const added = ids.filter(id => !previous.some(p => p.userId === id));
  const removed = previous.filter(p => !ids.includes(p.userId)).map(p => p.userId);
  if (removed.length) {
    await tx.taskAssignee.deleteMany({ where: { taskId, userId: { in: removed } } });
    await tx.appNotification.deleteMany({ where: { workspaceId, taskId, type: "TASK_ASSIGNED", recipientId: { in: removed } } });
  }
  if (!added.length) return;
  await tx.taskAssignee.createMany({ data: added.map(userId => ({ userId, taskId })) });
  for (const recipientId of added) await notifyWorkspace(tx, { workspaceId, actorId, recipientId, type: "TASK_ASSIGNED", taskId });
}
