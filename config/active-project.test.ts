import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ cookie: vi.fn(), findFirst: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.cookie }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { project: { findFirst: mocks.findFirst } } }));
import { getActiveProject, projectPermissionScope } from "@/lib/active-project";

describe("active project", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  it("checks membership and view permission even for the selected cookie", async () => {
    mocks.cookie.mockReturnValue({ value: "selected" });
    mocks.findFirst.mockResolvedValue({ id: "selected", name: "Project" });
    expect(await getActiveProject("user1", "workspace1")).toMatchObject({ id: "selected" });
    expect(mocks.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "selected", workspaceId: "workspace1", ...projectPermissionScope("user1", "view_work") } }));
  });
  it("falls back to another authorized project when a selection is no longer accessible", async () => {
    mocks.cookie.mockReturnValue({ value: "removed" });
    mocks.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "allowed", name: "Allowed" });
    expect(await getActiveProject("user1", "workspace1")).toMatchObject({ id: "allowed" });
  });
  it("excludes workspace viewers from write capabilities", () => {
    const scope = projectPermissionScope("user1", "manage_tasks");
    expect(scope.OR[1].members?.some.membership.role.in).not.toContain("VIEWER");
  });
});
