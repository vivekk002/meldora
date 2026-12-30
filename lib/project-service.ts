import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { lockWorkspaceManage, WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { createProjectSchema, projectRoleSchema } from "@/lib/project-validation";
import { z } from "zod";

export class InvalidProjectMembers extends Error {}
export class InvalidProjectRepository extends Error {}
export class ProjectNotFound extends Error {}
export class ProjectRoleInUse extends Error {}
export class InvalidProjectRole extends Error {}

type ProjectManager = { isAdmin: boolean; permissions: string[] };

/** Lock the project and actor membership while checking a delegated management capability. */
async function lockProjectManager(tx: Prisma.TransactionClient, userId: string, workspaceId: string, projectId: string, permission: "manage_members" | "manage_roles"): Promise<ProjectManager> {
  const memberships = await tx.$queryRaw<{ role: string }[]>`SELECT "role"::text AS "role" FROM "WorkspaceMember" WHERE "userId" = ${userId} AND "workspaceId" = ${workspaceId} FOR UPDATE`;
  if (!memberships[0] || memberships[0].role === "VIEWER") throw new WorkspaceWriteDenied();
  const projects = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Project" WHERE "id" = ${projectId} AND "workspaceId" = ${workspaceId} FOR UPDATE`;
  if (!projects.length) throw new ProjectNotFound();
  if (memberships[0].role === "ADMIN") return { isAdmin: true, permissions: [] };
  const projectMember = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } }, select: { role: { select: { permissions: true } } } });
  const permissions = projectMember?.role.permissions ?? [];
  if (!permissions.includes(permission)) throw new WorkspaceWriteDenied();
  return { isAdmin: false, permissions };
}

function assertGrantable(actor: ProjectManager, permissions: string[]) {
  if (!actor.isAdmin && permissions.some((permission) => !actor.permissions.includes(permission))) throw new WorkspaceWriteDenied();
}

const projectSetupSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional(),
  memberIds: z.array(z.string().min(1).max(128)).max(500).refine((ids) => new Set(ids).size === ids.length, "Members must be unique"),
  memberRoles: z.record(z.string(), z.enum(["Member", "Viewer"])).optional(),
  repositoryMappingIds: z.array(z.string().min(1).max(128)).max(50).refine((ids) => new Set(ids).size === ids.length, "Repositories must be unique").optional(),
}).refine((data) => Object.keys(data.memberRoles ?? {}).every((id) => data.memberIds.includes(id)), "Roles must belong to selected members");

const initialRoles = [
  { name: "Member", permissions: ["view_work", "manage_tasks", "manage_documents", "manage_decisions", "view_chat", "send_messages", "manage_channels"] },
  { name: "Viewer", permissions: ["view_work", "view_chat"] },
];

/** Workspace admins can create projects and select existing workspace members. */
export async function createManagedProject(userId: string, workspaceId: string, input: unknown) {
  const data = projectSetupSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    await lockWorkspaceManage(tx, userId, workspaceId);
    const members = await tx.workspaceMember.findMany({ where: { workspaceId, userId: { in: data.memberIds } }, select: { userId: true, role: true } });
    if (members.length !== data.memberIds.length) throw new InvalidProjectMembers("Project members must belong to the workspace");
    if (members.some((member) => member.role === "VIEWER" && data.memberRoles?.[member.userId] === "Member")) throw new InvalidProjectMembers("Workspace viewers must be assigned the Viewer role");
    const repoIds = data.repositoryMappingIds ?? [];
    if (repoIds.length) {
      const repos = await tx.workspaceGitHubRepository.findMany({
        where: { workspaceId, id: { in: repoIds }, status: "ACTIVE" },
        select: { id: true },
      });
      if (repos.length !== repoIds.length) throw new InvalidProjectRepository("Selected repositories must be active in this workspace");
    }
    const project = await tx.project.create({ data: { workspaceId, name: data.name, description: data.description || null } });
    await tx.channel.create({ data: { workspaceId, projectId: project.id, name: "general", description: "Open conversation for the project", isDefault: true } });
    const roles = await Promise.all(initialRoles.map((role) => tx.projectRole.create({ data: { ...role, projectId: project.id, workspaceId } })));
    const roleIds = new Map(roles.map((role) => [role.name, role.id]));
    if (members.length) await tx.projectMember.createMany({ data: members.map((member) => ({
      projectId: project.id, workspaceId, userId: member.userId,
      roleId: roleIds.get(data.memberRoles?.[member.userId] ?? (member.role === "VIEWER" ? "Viewer" : "Member"))!,
    })) });
    if (repoIds.length) await tx.projectGitHubRepository.createMany({
      data: repoIds.map((repositoryMappingId) => ({
        projectId: project.id,
        workspaceId,
        repositoryMappingId,
        linkedById: userId,
      })),
    });
    return project;
  });
}

export async function addProjectMember(userId: string, workspaceId: string, projectId: string, memberId: string, roleId?: string) {
  return prisma.$transaction(async (tx) => {
    const actor = await lockProjectManager(tx, userId, workspaceId, projectId, "manage_members");
    const member = await tx.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: memberId, workspaceId } }, select: { role: true } });
    if (!member) throw new InvalidProjectMembers("Project members must belong to the workspace");
    const role = await tx.projectRole.findFirst({ where: { projectId, workspaceId, ...(roleId ? { id: roleId } : { name: member.role === "VIEWER" ? "Viewer" : "Member" }) }, select: { id: true, permissions: true } });
    if (!role) throw new ProjectNotFound("The default project role is missing");
    assertGrantable(actor, role.permissions);
    return tx.projectMember.create({ data: { projectId, workspaceId, userId: memberId, roleId: role.id } });
  });
}

export async function removeProjectMember(userId: string, workspaceId: string, projectId: string, memberId: string) {
  return prisma.$transaction(async (tx) => {
    const actor = await lockProjectManager(tx, userId, workspaceId, projectId, "manage_members");
    const existing = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId, userId: memberId } }, select: { role: { select: { permissions: true } } } });
    if (!existing) throw new ProjectNotFound();
    assertGrantable(actor, existing.role.permissions);
    const result = await tx.projectMember.deleteMany({ where: { projectId, workspaceId, userId: memberId } });
    if (result.count !== 1) throw new ProjectNotFound();
  });
}

export async function changeProjectMemberRole(userId: string, workspaceId: string, projectId: string, memberId: string, roleId: string) {
  return prisma.$transaction(async (tx) => {
    const actor = await lockProjectManager(tx, userId, workspaceId, projectId, "manage_members");
    const [member, role] = await Promise.all([
      tx.projectMember.findUnique({ where: { projectId_userId: { projectId, userId: memberId } }, select: { role: { select: { permissions: true } } } }),
      tx.projectRole.findFirst({ where: { id: roleId, projectId, workspaceId }, select: { id: true, permissions: true } }),
    ]);
    if (!member || !role) throw new ProjectNotFound();
    assertGrantable(actor, member.role.permissions);
    assertGrantable(actor, role.permissions);
    await tx.projectMember.update({ where: { projectId_userId: { projectId, userId: memberId } }, data: { roleId: role.id } });
  });
}

export async function saveProjectRole(userId: string, workspaceId: string, projectId: string, input: unknown, roleId?: string) {
  const data = projectRoleSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    const actor = await lockProjectManager(tx, userId, workspaceId, projectId, "manage_roles");
    assertGrantable(actor, data.permissions);
    const duplicate = await tx.projectRole.findFirst({ where: { projectId, workspaceId, name: { equals: data.name, mode: "insensitive" }, ...(roleId ? { id: { not: roleId } } : {}) }, select: { id: true } });
    if (duplicate) throw new InvalidProjectRole("A role with this name already exists");
    if (!roleId) {
      if (await tx.projectRole.count({ where: { projectId, workspaceId } }) >= 30) throw new InvalidProjectRole("A project can have at most 30 roles");
      return tx.projectRole.create({ data: { ...data, projectId, workspaceId } });
    }
    const role = await tx.projectRole.findFirst({ where: { id: roleId, projectId, workspaceId }, select: { id: true, name: true, permissions: true } });
    if (!role) throw new ProjectNotFound();
    assertGrantable(actor, role.permissions);
    // Existing membership creation relies on these starter role names until a role is selected explicitly.
    if (["Member", "Viewer"].includes(role.name) && data.name !== role.name) throw new ProjectRoleInUse("Starter roles cannot be renamed");
    return tx.projectRole.update({ where: { id: role.id }, data });
  });
}

export async function deleteProjectRole(userId: string, workspaceId: string, projectId: string, roleId: string) {
  return prisma.$transaction(async (tx) => {
    const actor = await lockProjectManager(tx, userId, workspaceId, projectId, "manage_roles");
    const role = await tx.projectRole.findFirst({ where: { id: roleId, projectId, workspaceId }, select: { id: true, name: true, permissions: true, _count: { select: { members: true } } } });
    if (!role) throw new ProjectNotFound();
    assertGrantable(actor, role.permissions);
    if (["Member", "Viewer"].includes(role.name) || role._count.members) throw new ProjectRoleInUse("Remove assigned members or choose another role before deleting it");
    await tx.projectRole.delete({ where: { id: role.id } });
  });
}

export async function attachProjectRepository(userId: string, workspaceId: string, projectId: string, repositoryMappingId: string) {
  return prisma.$transaction(async (tx) => {
    await lockWorkspaceManage(tx, userId, workspaceId);
    const [project, repo] = await Promise.all([
      tx.project.findFirst({ where: { id: projectId, workspaceId }, select: { id: true } }),
      tx.workspaceGitHubRepository.findFirst({ where: { id: repositoryMappingId, workspaceId, status: "ACTIVE" }, select: { id: true } }),
    ]);
    if (!project) throw new ProjectNotFound("Project not found");
    if (!repo) throw new InvalidProjectRepository("Repository must be active in this workspace");
    return tx.projectGitHubRepository.upsert({
      where: { projectId_repositoryMappingId: { projectId, repositoryMappingId } },
      update: {},
      create: { projectId, workspaceId, repositoryMappingId, linkedById: userId },
    });
  });
}

export async function detachProjectRepository(userId: string, workspaceId: string, projectId: string, repositoryMappingId: string) {
  return prisma.$transaction(async (tx) => {
    await lockWorkspaceManage(tx, userId, workspaceId);
    const result = await tx.projectGitHubRepository.deleteMany({
      where: { projectId, workspaceId, repositoryMappingId },
    });
    if (result.count !== 1) throw new ProjectNotFound("Repository link not found");
  });
}

/** Create a project with its role definitions and initial workspace members atomically. */
export async function createProject(userId: string, workspaceId: string, input: unknown) {
  const data = createProjectSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    await lockWorkspaceManage(tx, userId, workspaceId);
    const memberIds = data.members.map((member) => member.userId);
    const workspaceMembers = await tx.workspaceMember.findMany({
      where: { workspaceId, userId: { in: memberIds } },
      select: { userId: true },
    });
    if (workspaceMembers.length !== memberIds.length) throw new InvalidProjectMembers("Project members must belong to the workspace");

    const project = await tx.project.create({
      data: { workspaceId, name: data.name, description: data.description || null },
    });
    await tx.channel.create({ data: { workspaceId, projectId: project.id, name: "general", description: "Open conversation for the project", isDefault: true } });
    const roles = await Promise.all(data.roles.map((role) => tx.projectRole.create({
      data: { projectId: project.id, workspaceId, name: role.name, permissions: role.permissions },
    })));
    const byName = new Map(roles.map((role) => [role.name.toLowerCase(), role.id]));
    if (data.members.length) {
      await tx.projectMember.createMany({
        data: data.members.map((member) => ({
          projectId: project.id,
          workspaceId,
          userId: member.userId,
          roleId: byName.get(member.roleName.toLowerCase())!,
        })),
      });
    }
    return project;
  });
}
