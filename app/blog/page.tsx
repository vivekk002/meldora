import { CategoryListing } from "@/components/marketing/category-listing";
import { ExploreLink } from "@/components/marketing/page-intro";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { resources, resourceUrl } from "@/lib/resources";

export const metadata = marketingMetadata(
  "Engineering Problems & Collaboration Blog",
  "Practical guides on solving everyday engineering team problems: re-debated decisions, buried chat threads, stale ADRs, slow onboarding, and design-doc drift.",
  "/blog",
);

export default function BlogPage() {
  const articles = resources
    .filter((resource) => resource.type === "blog")
    .sort((a, b) => (b.publishedAt > a.publishedAt ? 1 : -1))
    .map((resource) => ({
      href: resourceUrl(resource),
      title: resource.title,
      description: resource.description,
      meta: "Problem & solution",
      publishedAt: resource.publishedAt,
    }));

  return (
    <CategoryListing
      label="Blog"
      title="Real problems engineering teams face—and practical fixes"
      description="Each article starts with a specific breakdown in team memory or code review, lays out a lightweight habit that works in any stack, and shows how to run it in Meldora."
      sections={[{ title: "Latest problem & solution guides", items: articles }]}
      after={
        <section className="mt-16 rounded-xl border border-border bg-card p-6 sm:p-8">
          <h2 className="text-2xl font-semibold tracking-tight">Need a ready-to-use template instead?</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
            Start with our free copyable Markdown and CSV templates—no signup required to download and adapt for your repository or wiki.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
            <ExploreLink href="/templates/decision-log">Decision log table (MD &amp; CSV)</ExploreLink>
            <ExploreLink href="/guides/architecture-decision-record-template">ADR Markdown template</ExploreLink>
            <ExploreLink href="/guides/link-decisions-to-pull-requests">PR decision context snippet</ExploreLink>
          </div>
        </section>
      }
    />
  );
}
