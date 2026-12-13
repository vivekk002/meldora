import "server-only";
import { projectPermissionScope } from "@/lib/active-project";
import { workspaceResourceScope } from "@/lib/workspace-authorization";
import type { ProjectPermission } from "@/lib/project-permissions";

/** Workspace channels are open to members; project channels require the matching grant. */
export function channelScope(userId: string, permission: Extract<ProjectPermission, "view_chat" | "send_messages" | "manage_channels">) {
  return {
    isPrivate: false,
    OR: [
      { projectId: null, ...workspaceResourceScope(userId, permission === "view_chat" ? "read" : "write") },
      { project: { is: projectPermissionScope(userId, permission) } },
    ],
  };
}
