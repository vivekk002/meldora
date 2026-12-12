import { CategoryListing } from "@/components/marketing/category-listing";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { resources, resourceUrl } from "@/lib/resources";

export const metadata = marketingMetadata("Engineering Collaboration Blog", "Read practical articles on engineering decisions, project handovers and connecting technical choices to implementation.", "/blog");

export default function BlogPage() {
  const articles = resources.filter((resource) => resource.type === "blog").map((resource) => ({ href: resourceUrl(resource), title: resource.title, description: resource.description }));
  return <CategoryListing label="Blog" title="Ideas for better engineering collaboration" description="Practical ways to record decisions, share project context and connect the reasoning behind your team’s work." sections={[{ title: "Latest articles", items: articles }]} />;
}
