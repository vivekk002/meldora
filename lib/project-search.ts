import "server-only";

import { prisma } from "@/lib/prisma";
import { workspaceResourceScope } from "@/lib/workspace-authorization";
import { projectWorkScope } from "@/lib/active-project";

export async function searchProjectWork(userId: string, workspaceId: string, projectId: string, query: string) {
  const scope = { workspaceId, ...workspaceResourceScope(userId, "read"), ...projectWorkScope(userId, projectId, "view_work") };
  const match = { contains: query, mode: "insensitive" as const };
  const [documents, tasks, decisions] = await Promise.all([
    prisma.document.findMany({ where: { ...scope, title: match }, select: { id: true, title: true }, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take: 5 }),
    prisma.task.findMany({ where: { ...scope, OR: [{ title: match }, { description: match }] }, select: { id: true, title: true }, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take: 5 }),
    prisma.decision.findMany({ where: { ...scope, OR: [{ title: match }, { question: match }, { context: match }, { outcome: match }, { rationale: match }] }, select: { id: true, title: true }, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take: 5 }),
  ]);
  return { documents, tasks, decisions };
}
