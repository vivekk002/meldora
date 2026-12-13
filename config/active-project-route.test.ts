import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), workspace: vi.fn(), project: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/active-workspace", () => ({ getActiveWorkspace: mocks.workspace }));
vi.mock("@/lib/prisma", () => ({ prisma: { project: { findFirst: mocks.project } } }));
import { POST } from "@/app/api/v1/projects/active/route";

describe("active project selection", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ user: { id: "user1" } });
    mocks.workspace.mockResolvedValue({ workspaceId: "w1" });
  });
  it("does not set a selection when the project is inaccessible", async () => {
    mocks.project.mockResolvedValue(null);
    const response = await POST(new Request("http://localhost/api/v1/projects/active", { method: "POST", body: JSON.stringify({ projectId: "foreign" }) }));
    expect(response.status).toBe(404);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(mocks.project).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: "foreign", workspaceId: "w1" }) }));
  });
  it("sets an HttpOnly preference only for an authorized project", async () => {
    mocks.project.mockResolvedValue({ id: "allowed" });
    const response = await POST(new Request("http://localhost/api/v1/projects/active", { method: "POST", body: JSON.stringify({ projectId: "allowed" }) }));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/meldora-project=allowed.*httponly/i);
  });
  it("requires work visibility and the requested create permission", async () => {
    mocks.project.mockResolvedValue(null);
    const response = await POST(new Request("http://localhost/api/v1/projects/active", { method: "POST", body: JSON.stringify({ projectId: "allowed", permission: "manage_tasks" }) }));
    expect(response.status).toBe(404);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(mocks.project).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ AND: expect.arrayContaining([
      expect.objectContaining({ OR: expect.any(Array) }), expect.objectContaining({ OR: expect.any(Array) }),
    ]) }) }));
  });

});
