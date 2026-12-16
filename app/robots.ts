import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getSiteUrl, isCanonicalHost } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get("host");
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(isCanonicalHost(host) ? { sitemap: new URL("/sitemap.xml", getSiteUrl()).toString() } : {}),
  };
}
