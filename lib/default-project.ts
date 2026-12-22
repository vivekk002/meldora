import "server-only";

import type { Prisma } from "@prisma/client";
import { PROJECT_PERMISSIONS } from "@/lib/project-permissions";

/** Create the initial project and workspace chat in the workspace transaction. */
export async function createDefaultProject(tx: Prisma.TransactionClient, workspaceId: string, creatorId: string) {
  const project = await tx.project.create({ data: { workspaceId, name: "General", isDefault: true } });
  const projectId = project.id;
  await tx.channel.createMany({ data: [
    { workspaceId, name: "general", description: "Open conversation for the workspace", isDefault: true },
    { workspaceId, projectId, name: "general", description: "Open conversation for the project", isDefault: true },
  ] });
  const roles = await tx.projectRole.createManyAndReturn({
    select: { id: true, name: true },
    data: [
      { workspaceId, projectId, name: "Admin", permissions: [...PROJECT_PERMISSIONS] },
      { workspaceId, projectId, name: "Member", permissions: ["view_work", "manage_tasks", "manage_documents", "manage_decisions", "view_chat", "send_messages", "manage_channels"] },
      { workspaceId, projectId, name: "Viewer", permissions: ["view_work", "view_chat"] },
    ],
  });
  const admin = roles.find(role => role.name === "Admin");
  if (!admin) throw new Error("Missing default project admin role");
  await tx.projectMember.create({ data: { workspaceId, projectId, userId: creatorId, roleId: admin.id } });
  return project;
}
