import "server-only";

import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { hasProjectPermission, type ProjectPermission } from "@/lib/project-permissions";
import type { Prisma } from "@prisma/client";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";

type ProjectAccessRow = { workspaceRole: string; permissions: string[] | null };

const getProjectAccessRow = cache(async (userId: string, workspaceId: string, projectId: string) => {
  const rows = await prisma.$queryRaw<ProjectAccessRow[]>`
    SELECT wm."role"::text AS "workspaceRole", pr."permissions"
    FROM "Project" p
    JOIN "WorkspaceMember" wm
      ON wm."workspaceId" = p."workspaceId" AND wm."userId" = ${userId}
    LEFT JOIN "ProjectMember" pm
      ON pm."projectId" = p."id" AND pm."workspaceId" = p."workspaceId" AND pm."userId" = wm."userId"
    LEFT JOIN "ProjectRole" pr
      ON pr."id" = pm."roleId" AND pr."projectId" = p."id" AND pr."workspaceId" = p."workspaceId"
    WHERE p."id" = ${projectId} AND p."workspaceId" = ${workspaceId}
    LIMIT 1
  `;
  return rows[0] ?? null;
});

/** Resolve membership from the database, never from a client-supplied role. */
export async function canAccessProject(
  userId: string,
  workspaceId: string,
  projectId: string,
  permission: ProjectPermission,
): Promise<boolean> {
  const row = await getProjectAccessRow(userId, workspaceId, projectId);
  return Boolean(row && hasProjectPermission(row.workspaceRole, row.permissions, permission));
}

/** Serialize permission checks with project membership and role changes. */
export async function lockProjectPermission(tx: Prisma.TransactionClient, userId: string, workspaceId: string, projectId: string, permission: ProjectPermission) {
  const workspaceMembership = await tx.$queryRaw<{ role: string }[]>`SELECT "role"::text AS "role" FROM "WorkspaceMember" WHERE "userId" = ${userId} AND "workspaceId" = ${workspaceId} FOR UPDATE`;
  if (!workspaceMembership.length) throw new WorkspaceWriteDenied();
  const projects = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Project" WHERE "id" = ${projectId} AND "workspaceId" = ${workspaceId} FOR UPDATE`;
  if (!projects.length) throw new WorkspaceWriteDenied();
  if (workspaceMembership[0].role === "ADMIN") return;
  const member = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } }, select: { role: { select: { permissions: true } } } });
  if (!hasProjectPermission(workspaceMembership[0].role, member?.role.permissions, permission)) throw new WorkspaceWriteDenied();
}
