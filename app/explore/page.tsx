import { CategoryListing } from "@/components/marketing/category-listing";
import { ExploreLink } from "@/components/marketing/page-intro";
import { marketingMetadata } from "@/lib/marketing-metadata";

export const metadata = marketingMetadata(
  "Solutions, Integrations and Comparisons",
  "See when Meldora fits startup engineering teams, compare decision log software options, and review how the optional read-only GitHub integration works.",
  "/explore",
);

export default function ExplorePage() {
  return (
    <CategoryListing
      label="Explore"
      title="Decide whether Meldora fits your team"
      description="Review team workflows, optional GitHub permissions, and honest side-by-side comparisons before setting up a workspace."
      sections={[
        {
          title: "Solutions",
          items: [{ href: "/solutions/startup-teams", title: "For startup teams", description: "Prevent early engineering decisions and sprint trade-offs from vanishing as your team grows past a handful of people." }],
        },
        {
          title: "Integrations",
          items: [{ href: "/integrations/github", title: "GitHub integration (optional)", description: "Read-only access to pull requests, issues, and deployments, checked per viewer against both workspace and GitHub permissions." }],
        },
        {
          title: "Comparisons",
          items: [
            { href: "/compare/decision-log-tools", title: "Best decision log software compared", description: "Compare Markdown ADRs, Log4brains, Confluence, Notion, GitHub Projects, Linear, and Meldora side by side." },
            { href: "/compare/github-projects", title: "Meldora vs GitHub Projects", description: "See where GitHub Projects shines, where Meldora adds structured decisions and specs, and what stays separate." },
          ],
        },
      ]}
      after={
        <section className="mt-16 grid gap-6 border-t border-border pt-12 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">Meldora is a strong fit if…</h2>
            <ul className="mt-4 list-disc space-y-2.5 pl-5 text-sm leading-6 text-muted-foreground">
              <li>Your team keeps re-debating architectural or product trade-offs because rejected alternatives aren’t written down.</li>
              <li>You want decisions, tasks, specs, and optional PR links connected inside one workspace without heavy ceremony.</li>
              <li>You need strict per-viewer GitHub permission checks so private repos stay private.</li>
            </ul>
          </div>
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">You may not need it yet if…</h2>
            <ul className="mt-4 list-disc space-y-2.5 pl-5 text-sm leading-6 text-muted-foreground">
              <li>You specifically need Kanban boards, Gantt roadmaps, or automated two-way GitHub issue synchronization.</li>
              <li>Your workflow requires real-time multi-cursor document co-editing inside the workspace.</li>
              <li>A simple Markdown folder in Git already covers your team’s decision history cleanly.</li>
            </ul>
          </div>
          <div className="md:col-span-2">
            <div className="flex flex-wrap gap-x-8 gap-y-4">
              <ExploreLink href="/features">Explore all features</ExploreLink>
              <ExploreLink href="/guides/how-meldora-works">Read how Meldora works</ExploreLink>
              <ExploreLink href="/faq">Read the FAQ</ExploreLink>
            </div>
          </div>
        </section>
      }
    />
  );
}
