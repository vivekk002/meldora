import "server-only";

import type { Prisma } from "@prisma/client";
import { PROJECT_PERMISSIONS } from "@/lib/project-permissions";

/** Create the initial project and workspace chat in the workspace transaction. */
export async function createDefaultProject(tx: Prisma.TransactionClient, workspaceId: string, creatorId: string) {
  await tx.channel.create({ data: { workspaceId, name: "general", description: "Open conversation for the workspace", isDefault: true } });
  const project = await tx.project.create({ data: { workspaceId, name: "General", isDefault: true } });
  await tx.channel.create({ data: { workspaceId, projectId: project.id, name: "general", description: "Open conversation for the project", isDefault: true } });
  const roles = await Promise.all([
    tx.projectRole.create({ data: { workspaceId, projectId: project.id, name: "Admin", permissions: [...PROJECT_PERMISSIONS] } }),
    tx.projectRole.create({ data: { workspaceId, projectId: project.id, name: "Member", permissions: ["view_work", "manage_tasks", "manage_documents", "manage_decisions", "view_chat", "send_messages", "manage_channels"] } }),
    tx.projectRole.create({ data: { workspaceId, projectId: project.id, name: "Viewer", permissions: ["view_work", "view_chat"] } }),
  ]);
  await tx.projectMember.create({ data: { workspaceId, projectId: project.id, userId: creatorId, roleId: roles[0].id } });
  return project;
}
