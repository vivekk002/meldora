import type { Metadata } from "next";

export function marketingMetadata(title: string, description: string, path: string): Metadata {
  const fullTitle = `${title} | Meldora`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: "Meldora", title: fullTitle, description, url: path, images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Meldora workspace for software teams" }] },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: ["/opengraph-image"] },
  };
}
