import { CategoryListing } from "@/components/marketing/category-listing";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { resources, resourceUrl } from "@/lib/resources";

export const metadata = marketingMetadata(
  "Meldora Guides and Templates",
  "Browse step-by-step Meldora guides, free ADR and decision log templates (Markdown & CSV), and workflows for linking engineering decisions to GitHub PRs.",
  "/guides",
);

export default function GuidesPage() {
  const guides = resources
    .filter((resource) => resource.type === "guide")
    .map((resource) => ({
      href: resourceUrl(resource),
      title: resource.title,
      description: resource.description,
      meta: "Guide",
      publishedAt: resource.updatedAt ?? resource.publishedAt,
    }));

  return (
    <CategoryListing
      label="Guides"
      title="Guides and templates for connected engineering teams"
      description="Step-by-step setup guides, free Markdown and CSV templates, and review workflows you can adopt right away."
      sections={[
        {
          title: "Templates and workflows",
          description: "Copyable starting points for documenting architecture choices, indexing team decisions, and linking PRs.",
          items: [
            { href: "/templates/decision-log", title: "Engineering decision log template (Markdown & CSV)", description: "Scannable multi-decision index table with worked API rate-limiting and webhook retry examples.", meta: "Template", publishedAt: "2026-12-28" },
            { href: "/guides/architecture-decision-record-template", title: "Architecture decision record template and examples", description: "Single-decision ADR Markdown template with session auth and SSO supersession examples.", meta: "Template", publishedAt: "2026-12-28" },
            { href: "/guides/link-decisions-to-pull-requests", title: "Link engineering decisions to pull requests", description: "5-step code-review workflow and PR context snippet illustrated with Redis catalog caching.", meta: "Workflow", publishedAt: "2026-12-28" },
          ],
        },
        {
          title: "Meldora workspace guides",
          description: "How to run tasks, decisions, documents, chat, roles, and optional GitHub links inside Meldora.",
          items: guides,
        },
      ]}
    />
  );
}
