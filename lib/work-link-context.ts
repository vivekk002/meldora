import "server-only";
import { prisma } from "@/lib/prisma";
import { projectPermissionScope } from "@/lib/active-project";

export type WorkLinkKind = "task" | "document" | "decision" | "channel";

/** Resolve a shared work item without relying on the browser's selected workspace. */
export async function getWorkLinkContext(userId: string, kind: WorkLinkKind, id: string) {
  if (!id || id.length > 128) return null;
  if (kind === "channel") {
    return prisma.channel.findFirst({
      where: { id, isPrivate: false, workspace: { members: { some: { userId } } }, OR: [{ projectId: null }, { project: { is: projectPermissionScope(userId, "view_chat") } }] },
      select: { workspaceId: true, projectId: true },
    });
  }
  const where = { id, workspace: { members: { some: { userId } } }, project: { is: projectPermissionScope(userId, "view_work") } };
  const select = { workspaceId: true, projectId: true } as const;
  const item = kind === "task" ? await prisma.task.findFirst({ where, select }) : kind === "document" ? await prisma.document.findFirst({ where, select }) : await prisma.decision.findFirst({ where, select });
  return item?.projectId ? { workspaceId: item.workspaceId, projectId: item.projectId } : null;
}
