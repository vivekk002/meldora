import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import type { ProjectPermission } from "@/lib/project-permissions";

export const ACTIVE_PROJECT_COOKIE = "meldora-project";

/** Query scope for a project. Project membership is always checked server-side. */
export function projectPermissionScope(userId: string, permission: ProjectPermission) {
  const readOnly = permission === "view_work" || permission === "view_chat";
  return { OR: [
    { workspace: { members: { some: { userId, role: "ADMIN" as const } } } },
    { members: { some: { userId, role: { permissions: { has: permission } }, membership: { role: { in: readOnly ? ["ADMIN" as const, "MEMBER" as const, "VIEWER" as const] : ["ADMIN" as const, "MEMBER" as const] } } } } },
  ] };
}

/** Apply to a task, document, or decision query along with its workspaceId. */
export function projectWorkScope(userId: string, projectId: string, permission: ProjectPermission) {
  return { projectId, project: { is: { id: projectId, ...projectPermissionScope(userId, permission) } } };
}

const resolveActiveProject = cache(async (
  userId: string,
  workspaceId: string,
  permission: "view_work" | "view_chat",
  selected: string | undefined,
) => {
  const scope = { workspaceId, ...projectPermissionScope(userId, permission) };
  if (selected && selected.length <= 128) {
    const project = await prisma.project.findFirst({ where: { id: selected, ...scope }, select: { id: true, name: true, isDefault: true } });
    if (project) return project;
  }
  return prisma.project.findFirst({ where: scope, select: { id: true, name: true, isDefault: true }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }, { id: "asc" }] });
});

/** The cookie is a preference, not an authorization credential. */
export async function getActiveProject(userId: string, workspaceId: string, permission: "view_work" | "view_chat" = "view_work") {
  const selected = (await cookies()).get(ACTIVE_PROJECT_COOKIE)?.value;
  return resolveActiveProject(userId, workspaceId, permission, selected);
}
