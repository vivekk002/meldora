import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), workspace: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/active-workspace", () => ({ getActiveWorkspace: mocks.workspace }));
vi.mock("@/lib/prisma", () => ({ prisma: { invitation: { findMany: mocks.findMany } } }));
vi.mock("@/lib/workspace-authorization", () => ({ lockWorkspaceManage: vi.fn(), WorkspaceWriteDenied: class extends Error {} }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));
import { GET } from "@/app/api/v1/(routes)/workspace/invite/route";

describe("workspace invitation listing", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ user: { id: "admin" } });
    mocks.workspace.mockResolvedValue({ workspaceId: "w1", role: "ADMIN" });
    mocks.findMany.mockResolvedValue([
      { id: "active", email: "a@example.test", role: "MEMBER", token: "active-secret", expiresAt: new Date(Date.now() + 60000) },
      { id: "expired", email: "b@example.test", role: "VIEWER", token: "expired-secret", expiresAt: new Date(Date.now() - 60000) },
    ]);
  });
  it("limits the list to the current admin workspace and hides expired tokens", async () => {
    const result = await GET();
    const data = await result.json();
    expect(data).toEqual([expect.objectContaining({ id: "active", isExpired: false, token: "active-secret" }), expect.objectContaining({ id: "expired", isExpired: true, token: null })]);
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ workspaceId: "w1", workspace: { members: { some: { userId: "admin", role: "ADMIN" } } } }) }));
  });
  it("does not expose the list to workspace members", async () => {
    mocks.workspace.mockResolvedValue({ workspaceId: "w1", role: "MEMBER" });
    expect((await GET()).status).toBe(403);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});
