import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), active: vi.fn(), findMany: vi.fn(), create: vi.fn(), add: vi.fn(), remove: vi.fn(), change: vi.fn(), saveRole: vi.fn(), deleteRole: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/active-workspace", () => ({ getActiveWorkspace: mocks.active }));
vi.mock("@/lib/prisma", () => ({ prisma: { project: { findMany: mocks.findMany } } }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));
vi.mock("@/lib/project-service", () => ({
  createManagedProject: mocks.create, addProjectMember: mocks.add, removeProjectMember: mocks.remove, changeProjectMemberRole: mocks.change,
  saveProjectRole: mocks.saveRole, deleteProjectRole: mocks.deleteRole,
  InvalidProjectMembers: class extends Error {}, InvalidProjectRole: class extends Error {}, ProjectNotFound: class extends Error {}, ProjectRoleInUse: class extends Error {},
}));

import { GET, POST } from "@/app/api/v1/projects/route";
import { POST as addMember } from "@/app/api/v1/projects/[projectId]/members/route";
import { POST as createRole } from "@/app/api/v1/projects/[projectId]/roles/route";

describe("project routes", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ user: { id: "user1" } });
    mocks.active.mockResolvedValue({ workspaceId: "w1" });
    mocks.findMany.mockResolvedValue([]);
  });

  it("rejects unauthenticated project lists", async () => {
    mocks.auth.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("limits project listings to the current workspace and the user's projects or workspace admin access", async () => {
    expect((await GET()).status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {
      workspaceId: "w1", OR: [
        { workspace: { members: { some: { userId: "user1", role: "ADMIN" } } } },
        { members: { some: { userId: "user1" } } },
      ],
    } }));
  });

  it("uses the active workspace for project creation, ignoring any client workspace id", async () => {
    mocks.create.mockResolvedValue({ id: "p1", name: "New" });
    const response = await POST(new Request("http://localhost/api/v1/projects", { method: "POST", body: JSON.stringify({ name: "New", memberIds: [], workspaceId: "foreign" }) }));
    expect(response.status).toBe(201);
    expect(mocks.create).toHaveBeenCalledWith("user1", "w1", expect.anything());
  });

  it("rejects invalid membership input before calling the service", async () => {
    const response = await addMember(new Request("http://localhost/api/v1/projects/p1/members", { method: "POST", body: JSON.stringify({ userId: "" }) }), { params: Promise.resolve({ projectId: "p1" }) });
    expect(response.status).toBe(400);
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it("requires authentication to create a role", async () => {
    mocks.auth.mockResolvedValue(null);
    const response = await createRole(new Request("http://localhost/api/v1/projects/p1/roles", { method: "POST", body: JSON.stringify({ name: "Role", permissions: [] }) }), { params: Promise.resolve({ projectId: "p1" }) });
    expect(response.status).toBe(401);
    expect(mocks.saveRole).not.toHaveBeenCalled();
  });

  it("passes the session user and active workspace to role management", async () => {
    const response = await createRole(new Request("http://localhost/api/v1/projects/p1/roles", { method: "POST", body: JSON.stringify({ name: "Role", permissions: ["view_work"], workspaceId: "foreign" }) }), { params: Promise.resolve({ projectId: "p1" }) });
    expect(response.status).toBe(201);
    expect(mocks.saveRole).toHaveBeenCalledWith("user1", "w1", "p1", { name: "Role", permissions: ["view_work"] }, undefined);
  });
});
