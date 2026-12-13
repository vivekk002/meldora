import { z } from "zod";
import { PROJECT_PERMISSIONS, validateProjectPermissions } from "@/lib/project-permissions";

export const projectRoleSchema = z.object({
  name: z.string().trim().min(1).max(80),
  permissions: z.array(z.enum(PROJECT_PERMISSIONS)).max(PROJECT_PERMISSIONS.length),
}).superRefine((role, ctx) => {
  const error = validateProjectPermissions(role.permissions);
  if (error) ctx.addIssue({ code: "custom", message: error, path: ["permissions"] });
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional(),
  roles: z.array(projectRoleSchema).min(1).max(30),
  members: z.array(z.object({ userId: z.string().min(1).max(128), roleName: z.string().trim().min(1).max(80) })).max(500),
}).superRefine((input, ctx) => {
  const roleNames = input.roles.map((role) => role.name.toLowerCase());
  if (new Set(roleNames).size !== roleNames.length) ctx.addIssue({ code: "custom", message: "Role names must be unique", path: ["roles"] });
  if (new Set(input.members.map((member) => member.userId)).size !== input.members.length) ctx.addIssue({ code: "custom", message: "Each member can have one project role", path: ["members"] });
  if (input.members.some((member) => !roleNames.includes(member.roleName.toLowerCase()))) ctx.addIssue({ code: "custom", message: "Each member must have a valid project role", path: ["members"] });
});
