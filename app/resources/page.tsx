import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicLayout } from "@/components/marketing/public-layout";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { formatResourceDate, resources, resourceUrl } from "@/lib/resources";

export const metadata = marketingMetadata(
  "Software Team Guides, Templates & Articles",
  "Browse Meldora workspace guides, free ADR and decision log templates, and problem-and-solution articles for engineering teams.",
  "/resources",
);

export default function ResourcesPage() {
  const guides = resources.filter((resource) => resource.type === "guide");
  const articles = resources
    .filter((resource) => resource.type === "blog")
    .sort((a, b) => (b.publishedAt > a.publishedAt ? 1 : -1));

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
        <p className="text-sm font-medium text-primary">Resources</p>
        <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
          Guides, templates, and fixes for software teams
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">
          Practical solutions for recurring engineering problems—plus copyable Markdown and CSV templates and step-by-step Meldora guides.
        </p>

        <section className="mt-14">
          <h2 className="text-2xl font-semibold">Problem &amp; solution articles</h2>
          <p className="mt-2 text-muted-foreground">Tackle re-debated decisions, buried chat threads, stale ADRs, slow onboarding, and design-doc drift.</p>
          <ul className="mt-6 grid gap-x-10 md:grid-cols-2">
            {articles.map((resource) => (
              <li key={resource.slug} className="border-t border-border py-5">
                <Link href={resourceUrl(resource)} className="group flex items-start justify-between gap-4">
                  <span>
                    <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                      Published <time dateTime={resource.publishedAt}>{formatResourceDate(resource.publishedAt)}</time>
                    </span>
                    <span className="font-semibold group-hover:text-primary">{resource.title}</span>
                    <span className="mt-2 block text-sm leading-6 text-muted-foreground">{resource.description}</span>
                  </span>
                  <ArrowUpRight className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-semibold">Templates and workflows</h2>
          <ul className="mt-6 grid gap-x-10 md:grid-cols-2">
            <li className="border-t border-border py-5">
              <span className="mb-1.5 block text-xs font-medium text-muted-foreground">Updated <time dateTime="2026-12-28">{formatResourceDate("2026-12-28")}</time></span>
              <Link href="/templates/decision-log" className="font-semibold hover:text-primary">Engineering decision log template (Markdown &amp; CSV)</Link>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Scannable multi-decision index table with API rate-limiting and webhook retry examples.</p>
            </li>
            <li className="border-t border-border py-5">
              <span className="mb-1.5 block text-xs font-medium text-muted-foreground">Updated <time dateTime="2026-12-28">{formatResourceDate("2026-12-28")}</time></span>
              <Link href="/guides/architecture-decision-record-template" className="font-semibold hover:text-primary">Architecture decision record template</Link>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Single-decision ADR template with session auth and SSO supersession examples.</p>
            </li>
            <li className="border-t border-border py-5">
              <span className="mb-1.5 block text-xs font-medium text-muted-foreground">Updated <time dateTime="2026-12-28">{formatResourceDate("2026-12-28")}</time></span>
              <Link href="/guides/link-decisions-to-pull-requests" className="font-semibold hover:text-primary">Link decisions to pull requests</Link>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">5-step code-review workflow and PR context snippet with a Redis caching example.</p>
            </li>
          </ul>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-semibold">Meldora workspace guides</h2>
          <p className="mt-2 text-muted-foreground">Step-by-step setup and day-to-day workflows for your workspace.</p>
          <ul className="mt-6 grid gap-x-10 md:grid-cols-2">
            {guides.map((resource) => (
              <li key={resource.slug} className="border-t border-border py-5">
                <Link href={resourceUrl(resource)} className="group flex items-start justify-between gap-4">
                  <span>
                    <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                      Updated <time dateTime={resource.updatedAt ?? resource.publishedAt}>{formatResourceDate(resource.updatedAt ?? resource.publishedAt)}</time>
                    </span>
                    <span className="font-semibold group-hover:text-primary">{resource.title}</span>
                    <span className="mt-2 block text-sm leading-6 text-muted-foreground">{resource.description}</span>
                  </span>
                  <ArrowUpRight className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PublicLayout>
  );
}
