import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), allowed: vi.fn(), disconnect: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/github/request-origin", () => ({ allowedGitHubRequestOrigin: mocks.allowed }));
vi.mock("@/lib/github/oauth", () => ({ disconnectGitHubUserAuthorization: mocks.disconnect }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));
import { DELETE } from "@/app/api/v1/integrations/github/account/route";

describe("disconnect GitHub account route", () => {
  beforeEach(() => { vi.resetAllMocks(); mocks.auth.mockResolvedValue({ user: { id: "current-user" } }); mocks.allowed.mockReturnValue(true); });
  it("requires authentication", async () => {
    mocks.auth.mockResolvedValue(null);
    expect((await DELETE(new Request("http://localhost/api/v1/integrations/github/account", { method: "DELETE" }))).status).toBe(401);
    expect(mocks.disconnect).not.toHaveBeenCalled();
  });
  it("rejects requests from an unapproved origin", async () => {
    mocks.allowed.mockReturnValue(false);
    expect((await DELETE(new Request("http://localhost/api/v1/integrations/github/account", { method: "DELETE" }))).status).toBe(403);
    expect(mocks.disconnect).not.toHaveBeenCalled();
  });
  it("only disconnects the currently authenticated user", async () => {
    mocks.disconnect.mockResolvedValue(undefined);
    const response = await DELETE(new Request("http://localhost/api/v1/integrations/github/account?userId=someone-else", { method: "DELETE" }));
    expect(response.status).toBe(200);
    expect(mocks.disconnect).toHaveBeenCalledWith("current-user");
  });
});
