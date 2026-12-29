import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getSiteUrl, isCanonicalHost } from "@/lib/seo";
import { resources, resourceUrl } from "@/lib/resources";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const host = (await headers()).get("host");
  if (!isCanonicalHost(host)) return [];
  const site = getSiteUrl();
  return ["/", "/about", "/privacy", "/terms", "/security", "/faq", "/features", "/guides", "/blog", "/explore", "/features/decision-log", "/features/context-timeline", "/features/tasks", "/features/documents", "/integrations/github", "/guides/architecture-decision-record-template", "/guides/link-decisions-to-pull-requests", "/templates/decision-log", "/solutions/startup-teams", "/compare/github-projects", "/compare/decision-log-tools", "/resources", ...resources.map(resourceUrl)].map((path) => ({ url: new URL(path, site).toString() }));
}
