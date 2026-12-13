import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ auth: vi.fn(), resolve: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/active-workspace", () => ({ ACTIVE_WORKSPACE_COOKIE: "meldora-workspace" }));
vi.mock("@/lib/active-project", () => ({ ACTIVE_PROJECT_COOKIE: "meldora-project" }));
vi.mock("@/lib/work-link-context", () => ({ getWorkLinkContext: mocks.resolve }));
import { POST } from "@/app/api/v1/work/open/route";

const request = (body: object) => new Request("http://localhost/api/v1/work/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
describe("shared work context", () => {
  beforeEach(() => { vi.resetAllMocks(); mocks.auth.mockResolvedValue({ user: { id: "user" } }); });
  it("sets both context cookies only after resolving accessible work", async () => {
    mocks.resolve.mockResolvedValue({ workspaceId: "w1", projectId: "p1" });
    const response = await POST(request({ kind: "task", id: "t1" }));
    expect(response.status).toBe(200);
    expect(mocks.resolve).toHaveBeenCalledWith("user", "task", "t1");
    expect(response.cookies.get("meldora-workspace")?.value).toBe("w1");
    expect(response.cookies.get("meldora-project")?.value).toBe("p1");
  });
  it("does not switch context for inaccessible or revoked work", async () => {
    mocks.resolve.mockResolvedValue(null);
    const response = await POST(request({ kind: "document", id: "private" }));
    expect(response.status).toBe(404);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
  it("rejects unsupported work kinds before resolving", async () => {
    expect((await POST(request({ kind: "workspace", id: "w1" }))).status).toBe(400);
    expect(mocks.resolve).not.toHaveBeenCalled();
  });
});
