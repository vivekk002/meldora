import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getSiteUrl, isCanonicalHost } from "@/lib/seo";
import { resources, resourceUrl } from "@/lib/resources";

export const dynamic = "force-dynamic";

// Verified last-modified dates from git history for static public pages.
const STATIC_ROUTES: { path: string; lastModified: string }[] = [
  { path: "/", lastModified: "2026-12-28" },
  { path: "/about", lastModified: "2026-12-28" },
  { path: "/privacy", lastModified: "2026-12-22" },
  { path: "/terms", lastModified: "2026-12-16" },
  { path: "/security", lastModified: "2026-12-16" },
  { path: "/faq", lastModified: "2026-12-13" },
  { path: "/features", lastModified: "2026-12-28" },
  { path: "/guides", lastModified: "2026-12-28" },
  { path: "/blog", lastModified: "2026-12-28" },
  { path: "/explore", lastModified: "2026-12-29" },
  { path: "/features/decision-log", lastModified: "2026-12-29" },
  { path: "/features/context-timeline", lastModified: "2026-12-28" },
  { path: "/features/tasks", lastModified: "2026-12-22" },
  { path: "/features/documents", lastModified: "2026-12-13" },
  { path: "/integrations/github", lastModified: "2026-12-16" },
  { path: "/guides/architecture-decision-record-template", lastModified: "2026-12-28" },
  { path: "/guides/link-decisions-to-pull-requests", lastModified: "2026-12-28" },
  { path: "/templates/decision-log", lastModified: "2026-12-28" },
  { path: "/solutions/startup-teams", lastModified: "2026-12-28" },
  { path: "/compare/github-projects", lastModified: "2026-12-29" },
  { path: "/compare/decision-log-tools", lastModified: "2026-12-29" },
  { path: "/resources", lastModified: "2026-12-28" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const host = (await headers()).get("host");
  if (!isCanonicalHost(host)) return [];
  const site = getSiteUrl();
  return [
    ...STATIC_ROUTES.map(({ path, lastModified }) => ({
      url: new URL(path, site).toString(),
      lastModified,
    })),
    ...resources.map((resource) => ({
      url: new URL(resourceUrl(resource), site).toString(),
      lastModified: resource.updatedAt ?? resource.publishedAt,
    })),
  ];
}
