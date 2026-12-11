import "server-only";

import { Role, type Prisma } from "@prisma/client";

/**
 * Baseline workspace capabilities. These apply to workspace membership roles,
 * never the global User.role. Additional resource-specific restrictions (for
 * example private channels) must be applied alongside these rules.
 */
export type WorkspaceCapability = "read" | "write" | "manage";

const capabilityRoles: Record<WorkspaceCapability, readonly Role[]> = {
  read: [Role.ADMIN, Role.MEMBER, Role.VIEWER],
  write: [Role.ADMIN, Role.MEMBER],
  manage: [Role.ADMIN],
};

export function hasWorkspaceCapability(role: Role, capability: WorkspaceCapability): boolean {
  return capabilityRoles[capability].includes(role);
}

/**
 * Add to a workspace query. Derive userId from a verified server session, not
 * from request input. The database evaluates the membership and role together.
 */
export function authorizedWorkspaceWhere(userId: string, capability: WorkspaceCapability): Prisma.WorkspaceWhereInput {
  return {
    members: { some: { userId, role: { in: [...capabilityRoles[capability]] } } },
  };
}

/**
 * Add directly to the where clause of a resource with a workspace relation.
 * For writes, include this filter in the mutation itself (for example,
 * updateMany/deleteMany), not only in a preceding lookup.
 */
export function workspaceResourceScope(userId: string, capability: WorkspaceCapability) {
  return { workspace: authorizedWorkspaceWhere(userId, capability) };
}

export class WorkspaceWriteDenied extends Error {}

/** Lock membership until the creating transaction commits or rolls back. */
export async function lockWorkspaceCapability(
  tx: Prisma.TransactionClient,
  userId: string,
  workspaceId: string,
  capability: WorkspaceCapability,
) {
  const memberships = await tx.$queryRaw<{ role: Role }[]>`
    SELECT "role" FROM "WorkspaceMember"
    WHERE "userId" = ${userId} AND "workspaceId" = ${workspaceId}
    FOR UPDATE
  `;
  if (!memberships[0] || !hasWorkspaceCapability(memberships[0].role, capability)) throw new WorkspaceWriteDenied();
}

export function lockWorkspaceWrite(tx: Prisma.TransactionClient, userId: string, workspaceId: string) {
  return lockWorkspaceCapability(tx, userId, workspaceId, "write");
}

export function lockWorkspaceManage(tx: Prisma.TransactionClient, userId: string, workspaceId: string) {
  return lockWorkspaceCapability(tx, userId, workspaceId, "manage");
}
