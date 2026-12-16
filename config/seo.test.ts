import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ headers: vi.fn() }));
vi.mock("next/headers", () => ({ headers: mocks.headers }));
import { getSiteUrl, isCanonicalHost, isLocalSeoAuditHost, isPrivateRoute } from "@/lib/seo";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { resources, resourceUrl } from "@/lib/resources";

describe("SEO origin and indexing policy", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

  it("uses the production domain by default", () => {
    vi.stubEnv("SITE_URL", "");
    expect(getSiteUrl().href).toBe("https://meldora.site/");
    expect(isCanonicalHost("meldora.site")).toBe(true);
    expect(isCanonicalHost("preview.example.com")).toBe(false);
    expect(isCanonicalHost("localhost:3000")).toBe(false);
  });

  it("marks private routes without matching similarly named public routes", () => {
    expect(isPrivateRoute("/dashboard/tasks")).toBe(true);
    expect(isPrivateRoute("/invite/token")).toBe(true);
    expect(isPrivateRoute("/api/v1/tasks")).toBe(true);
    expect(isPrivateRoute("/")).toBe(false);
    expect(isPrivateRoute("/features/login-help")).toBe(false);
  });

  it("only permits the opt-in local audit host", () => {
    vi.stubEnv("LOCAL_SEO_AUDIT", "0");
    expect(isLocalSeoAuditHost("localhost:3001")).toBe(false);
    vi.stubEnv("LOCAL_SEO_AUDIT", "1");
    expect(isLocalSeoAuditHost("localhost:3001")).toBe(true);
    expect(isLocalSeoAuditHost("localhost:3000")).toBe(false);
    expect(isLocalSeoAuditHost("example.com")).toBe(false);
  });

  it("publishes the public pages in the production sitemap", async () => {
    vi.stubEnv("SITE_URL", "https://meldora.site");
    mocks.headers.mockResolvedValue(new Headers({ host: "meldora.site" }));
    expect(await sitemap()).toEqual([
      { url: "https://meldora.site/" },
      { url: "https://meldora.site/about" },
      { url: "https://meldora.site/faq" },
      { url: "https://meldora.site/features" },
      { url: "https://meldora.site/guides" },
      { url: "https://meldora.site/blog" },
      { url: "https://meldora.site/explore" },
      { url: "https://meldora.site/features/decision-log" },
      { url: "https://meldora.site/features/context-timeline" },
      { url: "https://meldora.site/features/tasks" },
      { url: "https://meldora.site/features/documents" },
      { url: "https://meldora.site/integrations/github" },
      { url: "https://meldora.site/guides/architecture-decision-record-template" },
      { url: "https://meldora.site/guides/link-decisions-to-pull-requests" },
      { url: "https://meldora.site/solutions/startup-teams" },
      { url: "https://meldora.site/compare/github-projects" },
      { url: "https://meldora.site/resources" },
      ...resources.map((resource) => ({ url: `https://meldora.site${resourceUrl(resource)}` })),
    ]);
    expect((await robots()).sitemap).toBe("https://meldora.site/sitemap.xml");
  });

  it("does not publish the production sitemap on a preview host", async () => {
    vi.stubEnv("SITE_URL", "https://meldora.site");
    mocks.headers.mockResolvedValue(new Headers({ host: "preview.example.com" }));
    expect(await sitemap()).toEqual([]);
    expect((await robots()).sitemap).toBeUndefined();
  });
});
