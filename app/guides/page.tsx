import { CategoryListing } from "@/components/marketing/category-listing";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { resources, resourceUrl } from "@/lib/resources";

export const metadata = marketingMetadata("Meldora Guides and Templates", "Browse step-by-step Meldora guides, an architecture decision record template and practical GitHub workflows.", "/guides");

export default function GuidesPage() {
  const guides = resources.filter((resource) => resource.type === "guide").map((resource) => ({ href: resourceUrl(resource), title: resource.title, description: resource.description }));
  return <CategoryListing label="Guides" title="Guides for using Meldora" description="Get started with your workspace, learn its features, and find practical templates for your team’s work." sections={[
    { title: "Meldora guides", description: "Step-by-step help with tasks, decisions, documents and workspace collaboration.", items: guides },
    { title: "Templates and workflows", description: "Practical starting points for documenting and connecting engineering decisions.", items: [
      { href: "/guides/architecture-decision-record-template", title: "Architecture decision record template and example", description: "Copy an ADR template and see a worked example of a technical decision." },
      { href: "/guides/link-decisions-to-pull-requests", title: "Link engineering decisions to pull requests", description: "Connect the reasoning behind a change to its implementation." },
    ] },
  ]} />;
}
