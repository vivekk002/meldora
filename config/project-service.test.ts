import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    workspaceMember: { findMany: vi.fn(), findUnique: vi.fn() },
    project: { create: vi.fn(), findFirst: vi.fn() },
    channel: { create: vi.fn() },
    projectRole: { create: vi.fn(), findFirst: vi.fn() },
    projectMember: { createMany: vi.fn(), create: vi.fn(), deleteMany: vi.fn(), findUnique: vi.fn() },
  };
  return { tx, lock: vi.fn(), transaction: vi.fn(async (fn: (value: typeof tx) => unknown) => fn(tx)) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: mocks.transaction } }));
vi.mock("@/lib/workspace-authorization", () => ({ lockWorkspaceManage: mocks.lock }));
import { addProjectMember, createManagedProject, InvalidProjectMembers, ProjectNotFound, removeProjectMember } from "@/lib/project-service";

describe("project management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.lock.mockResolvedValue(undefined);
    mocks.tx.$queryRaw.mockResolvedValueOnce([{ role: "ADMIN" }]).mockResolvedValueOnce([{ id: "p1" }]);
    mocks.tx.project.create.mockResolvedValue({ id: "p1", name: "Project" });
    mocks.tx.projectRole.create.mockImplementation(async ({ data }) => ({ id: `role-${data.name}`, name: data.name }));
  });

  it("creates roles and assigns selected workspace members without upgrading viewers", async () => {
    mocks.tx.workspaceMember.findMany.mockResolvedValue([{ userId: "user1", role: "MEMBER" }, { userId: "user2", role: "VIEWER" }]);
    await createManagedProject("admin", "w1", { name: "Project", memberIds: ["user1", "user2"] });
    expect(mocks.lock).toHaveBeenCalledWith(mocks.tx, "admin", "w1");
    expect(mocks.tx.channel.create).toHaveBeenCalledWith({ data: { workspaceId: "w1", projectId: "p1", name: "general", description: "Open conversation for the project", isDefault: true } });
    expect(mocks.tx.projectMember.createMany).toHaveBeenCalledWith({ data: [
      { projectId: "p1", workspaceId: "w1", userId: "user1", roleId: "role-Member" },
      { projectId: "p1", workspaceId: "w1", userId: "user2", roleId: "role-Viewer" },
    ] });
  });

  it("rejects people outside the workspace before creating a project", async () => {
    mocks.tx.workspaceMember.findMany.mockResolvedValue([]);
    await expect(createManagedProject("admin", "w1", { name: "Project", memberIds: ["outsider"] })).rejects.toBeInstanceOf(InvalidProjectMembers);
    expect(mocks.tx.project.create).not.toHaveBeenCalled();
  });

  it("does not mutate anything if workspace admin access is denied", async () => {
    mocks.lock.mockRejectedValue(new Error("denied"));
    await expect(createManagedProject("member", "w1", { name: "Project", memberIds: [] })).rejects.toThrow("denied");
    expect(mocks.tx.project.create).not.toHaveBeenCalled();
  });

  it("rejects adding someone to a project in another workspace", async () => {
    mocks.tx.$queryRaw.mockReset().mockResolvedValueOnce([{ role: "ADMIN" }]).mockResolvedValueOnce([]);
    await expect(addProjectMember("admin", "w1", "foreign-project", "user1")).rejects.toBeInstanceOf(ProjectNotFound);
    expect(mocks.tx.projectMember.create).not.toHaveBeenCalled();
    expect(mocks.tx.workspaceMember.findUnique).not.toHaveBeenCalled();
  });

  it("scopes member removal to the current workspace and project", async () => {
    mocks.tx.projectMember.deleteMany.mockResolvedValue({ count: 0 });
    mocks.tx.projectMember.findUnique.mockResolvedValue({ role: { permissions: [] } });
    await expect(removeProjectMember("admin", "w1", "p1", "user1")).rejects.toBeInstanceOf(ProjectNotFound);
    expect(mocks.tx.projectMember.deleteMany).toHaveBeenCalledWith({ where: { projectId: "p1", workspaceId: "w1", userId: "user1" } });
  });
});
