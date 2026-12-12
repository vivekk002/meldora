import { notFound } from "next/navigation";
import { ResourceArticle } from "@/components/marketing/resource-article";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { resources, resourceUrl } from "@/lib/resources";

const guides = resources.filter((resource) => resource.type === "guide");
export const dynamicParams = false;
export function generateStaticParams() { return guides.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = guides.find((item) => item.slug === slug);
  if (!guide) return {};
  return marketingMetadata(guide.title, guide.description, resourceUrl(guide));
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = guides.find((item) => item.slug === slug);
  if (!guide) notFound();
  return <ResourceArticle resource={guide} />;
}
