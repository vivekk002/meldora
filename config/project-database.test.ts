import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { vi } from "vitest";

vi.mock("server-only", () => ({}));
import { createManagedProject, addProjectMember, removeProjectMember, changeProjectMemberRole, saveProjectRole, deleteProjectRole, InvalidProjectMembers, InvalidProjectRole, ProjectRoleInUse } from "@/lib/project-service";
import { canAccessProject, lockProjectPermission } from "@/lib/project-authorization";
import { projectPermissionScope, projectWorkScope } from "@/lib/active-project";
import { prisma } from "@/lib/prisma";
import { createDefaultProject } from "@/lib/default-project";
import { createDecision, getDecision, updateDecision, DecisionError } from "@/lib/decision-service";

const enabled = process.env.PROJECT_INTEGRATION_TEST === "1";
const database = enabled ? new URL(process.env.DATABASE_URL!) : null;
if (enabled && (!database || !["localhost", "127.0.0.1", "[::1]"].includes(database.hostname) || !/^\/meldora_migration_test_[a-f0-9]{12}$/.test(database.pathname))) {
  throw new Error("Project integration tests require the temporary local migration test database");
}

describe.skipIf(!enabled)("project management with PostgreSQL", () => {
  let projectId = "";
  afterAll(async () => { await (prisma as PrismaClient).$disconnect(); });

  it("creates a default project and creator membership for new workspaces atomically", async () => {
    const workspaceId = "new-workspace";
    await prisma.$transaction(async (tx) => {
      await tx.workspace.create({ data: { id: workspaceId, name: "New workspace", members: { create: { userId: "u1", role: "ADMIN" } } } });
      await createDefaultProject(tx, workspaceId, "u1");
    });
    const project = await prisma.project.findFirstOrThrow({ where: { workspaceId, isDefault: true }, include: { roles: true, members: true } });
    expect(project.name).toBe("General");
    expect(project.roles.map((role) => role.name).sort()).toEqual(["Admin", "Member", "Viewer"]);
    expect(project.members.map((member) => member.userId)).toEqual(["u1"]);
  });

  it("creates a project for workspace members and preserves viewer permissions", async () => {
    const project = await createManagedProject("u1", "w1", { name: "New project", memberIds: ["u2"] });
    projectId = project.id;
    const membership = await prisma.projectMember.findUniqueOrThrow({ where: { projectId_userId: { projectId, userId: "u2" } }, include: { role: true } });
    expect(membership.role.name).toBe("Viewer");
    expect(await canAccessProject("u1", "w1", projectId, "manage_roles")).toBe(true);
    expect(await canAccessProject("u2", "w1", projectId, "view_work")).toBe(true);
    expect(await canAccessProject("u2", "w1", projectId, "manage_tasks")).toBe(false);
  });

  it("denies non-admin changes and users outside the workspace", async () => {
    await expect(createManagedProject("u2", "w1", { name: "Forbidden", memberIds: [] })).rejects.toThrow();
    await expect(addProjectMember("u1", "w1", projectId, "not-a-member")).rejects.toBeInstanceOf(InvalidProjectMembers);
    expect(await canAccessProject("u1", "w2", projectId, "view_work")).toBe(false);
  });

  it("revokes project access immediately when a member is removed", async () => {
    await removeProjectMember("u1", "w1", projectId, "u2");
    expect(await canAccessProject("u2", "w1", projectId, "view_work")).toBe(false);
    await addProjectMember("u1", "w1", projectId, "u2");
    expect(await canAccessProject("u2", "w1", projectId, "view_work")).toBe(true);
  });

  it("assigns custom roles and enforces delegated permissions without escalation", async () => {
    const manager = await saveProjectRole("u1", "w1", projectId, { name: "Manager", permissions: ["view_work", "manage_members", "manage_roles"] });
    await addProjectMember("u1", "w1", projectId, "u3", manager.id);
    expect(await canAccessProject("u3", "w1", projectId, "manage_members")).toBe(true);
    await expect(saveProjectRole("u3", "w1", projectId, { name: "Escalated", permissions: ["view_work", "manage_github"] })).rejects.toThrow();
    const elevated = await saveProjectRole("u1", "w1", projectId, { name: "Maintainer", permissions: ["view_work", "manage_github"] });
    await expect(changeProjectMemberRole("u3", "w1", projectId, "u2", elevated.id)).rejects.toThrow();
    await expect(saveProjectRole("u1", "w1", projectId, { name: "manager", permissions: [] })).rejects.toBeInstanceOf(InvalidProjectRole);
    await expect(deleteProjectRole("u1", "w1", projectId, manager.id)).rejects.toBeInstanceOf(ProjectRoleInUse);
    await removeProjectMember("u1", "w1", projectId, "u3");
    await deleteProjectRole("u1", "w1", projectId, manager.id);
    expect(await canAccessProject("u3", "w1", projectId, "manage_members")).toBe(false);
  });

  it("keeps workspace viewers read-only even if a role grants management", async () => {
    const role = await saveProjectRole("u1", "w1", projectId, { name: "Manager2", permissions: ["view_work", "manage_members"] });
    await changeProjectMemberRole("u1", "w1", projectId, "u2", role.id);
    expect(await canAccessProject("u2", "w1", projectId, "manage_members")).toBe(false);
    await expect(addProjectMember("u2", "w1", projectId, "u3")).rejects.toThrow();
  });

  it("scopes project reads and writes to current membership and permissions", async () => {
    const other = await createManagedProject("u1", "w1", { name: "Other project", memberIds: ["u3"] });
    const visibleToViewer = await prisma.project.findMany({ where: { workspaceId: "w1", ...projectPermissionScope("u2", "view_work") }, select: { id: true } });
    expect(visibleToViewer.some((item) => item.id === projectId)).toBe(true);
    expect(visibleToViewer.some((item) => item.id === other.id)).toBe(false);
    const viewerWritable = await prisma.project.findMany({ where: { workspaceId: "w1", ...projectPermissionScope("u2", "manage_members") }, select: { id: true } });
    expect(viewerWritable).toHaveLength(0);
    await expect(prisma.$transaction((tx) => lockProjectPermission(tx, "u2", "w1", projectId, "manage_members"))).rejects.toThrow();
    await expect(prisma.$transaction((tx) => lockProjectPermission(tx, "u1", "w1", other.id, "manage_tasks"))).resolves.toBeUndefined();
    await prisma.task.createMany({ data: [
      { id: "scope-task-a", title: "A", creatorId: "u1", workspaceId: "w1", projectId },
      { id: "scope-task-b", title: "B", creatorId: "u1", workspaceId: "w1", projectId: other.id },
    ] });
    const allowed = await prisma.task.findMany({ where: { workspaceId: "w1", ...projectWorkScope("u2", projectId, "view_work") }, select: { id: true } });
    expect(allowed.map((task) => task.id)).toContain("scope-task-a");
    expect(await prisma.task.findMany({ where: { workspaceId: "w1", ...projectWorkScope("u2", other.id, "view_work") } })).toHaveLength(0);
    expect(await prisma.task.findMany({ where: { workspaceId: "w1", ...projectWorkScope("u2", projectId, "manage_tasks") } })).toHaveLength(0);
  });

  it("rejects decision access and links across project boundaries", async () => {
    const other = await createManagedProject("u1", "w1", { name: "Isolated", memberIds: ["u3"] });
    const document = await prisma.document.create({ data: { title: "Other project document", content: "private", workspaceId: "w1", projectId: other.id, authorId: "u1" } });
    const decision = await createDecision("u1", "w1", projectId, { title: "Project decision" });
    expect(await getDecision("u2", "w1", other.id, decision.id)).toBeNull();
    await expect(updateDecision("u1", "w1", other.id, decision.id, { expectedVersion: decision.version, title: "Changed" })).rejects.toBeInstanceOf(DecisionError);
    await expect(updateDecision("u1", "w1", projectId, decision.id, { expectedVersion: decision.version, links: [{ type: "DOCUMENTED_IN", targetId: document.id }] })).rejects.toBeInstanceOf(DecisionError);
    expect((await prisma.decision.findUniqueOrThrow({ where: { id: decision.id } })).title).toBe("Project decision");
  });
});
