/** Permissions that a workspace admin can grant to a custom project role. */
export const PROJECT_PERMISSIONS = [
  "view_work",
  "manage_tasks",
  "manage_documents",
  "manage_decisions",
  "view_chat",
  "send_messages",
  "manage_channels",
  "manage_members",
  "manage_roles",
  "manage_github",
] as const;

export type ProjectPermission = (typeof PROJECT_PERMISSIONS)[number];

export function isProjectPermission(value: string): value is ProjectPermission {
  return (PROJECT_PERMISSIONS as readonly string[]).includes(value);
}

export function validateProjectPermissions(values: readonly string[]): string | null {
  if (values.some((value) => !isProjectPermission(value))) return "Unknown project permission";
  if (new Set(values).size !== values.length) return "Duplicate project permission";
  if (values.some((value) => ["manage_tasks", "manage_documents", "manage_decisions", "manage_github"].includes(value)) && !values.includes("view_work")) {
    return "Managing project work requires permission to view it";
  }
  if (values.some((value) => ["send_messages", "manage_channels"].includes(value)) && !values.includes("view_chat")) {
    return "Sending messages or managing channels requires permission to view chat";
  }
  return null;
}

/** Invitees need a destination they can open. Avoid assigning latent write access to viewers. */
export function canInviteToProject(workspaceRole: string, permissions: readonly string[]) {
  if (!permissions.includes("view_work") && !permissions.includes("view_chat")) return false;
  if (workspaceRole === "MEMBER") return true;
  return workspaceRole === "VIEWER" && permissions.every((value) => value === "view_work" || value === "view_chat");
}

/** Workspace admins bypass project membership; other users require an explicit grant. */
export function hasProjectPermission(
  workspaceRole: string,
  rolePermissions: readonly string[] | null | undefined,
  permission: ProjectPermission,
): boolean {
  if (workspaceRole === "ADMIN") return true;
  if (workspaceRole === "VIEWER" && permission !== "view_work" && permission !== "view_chat") return false;
  return Boolean(rolePermissions?.includes(permission));
}
