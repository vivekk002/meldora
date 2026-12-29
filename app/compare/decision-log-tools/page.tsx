import Link from "next/link";
import { PublicLayout } from "@/components/marketing/public-layout";
import { ExploreLink, PageIntro } from "@/components/marketing/page-intro";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { formatResourceDate } from "@/lib/resources";
import { getSiteUrl } from "@/lib/seo";

const PUBLISHED_AT = "2026-12-29";

export const metadata = marketingMetadata(
  "Best Decision Log Software for Engineering Teams (2026)",
  "Compare six ways software teams run an engineering decision log: Markdown ADRs in Git, Log4brains, Confluence, Notion, GitHub Projects, Linear, and Meldora—with honest trade-offs.",
  "/compare/decision-log-tools",
);

const tools = [
  {
    name: "Plain Markdown ADRs in Git",
    bestFor: "Small repos that want zero extra tools and full version control next to code.",
    structure: "Free-form files (e.g. MADR template); lifecycle & supersession maintained manually.",
    linksToCode: "Lives inside the repo; referenced manually in PRs and commit messages.",
    tradeOff: "Easy to start, zero vendor lock-in; review reminders, cross-repo search, and stale-link hygiene are manual.",
  },
  {
    name: "Log4brains (Open Source)",
    bestFor: "Engineering teams committed to docs-as-code who want a published searchable ADR site.",
    structure: "CLI scaffolds ADRs from templates (e.g. MADR); extracts metadata and Git history into a static Next.js site.",
    linksToCode: "Reviewed via Pull Requests / Merge Requests; supports monorepos and multi-package repos.",
    tradeOff: "Free (Apache 2.0) and great for publishing ADRs; does not manage tasks, chat, or interactive review reminders.",
  },
  {
    name: "Confluence (Decisions / DACI)",
    bestFor: "Organizations already running Atlassian who want cross-functional decision logs with stakeholder mentions.",
    structure: "Official Decisions blueprint & DACI templates; Page Properties Report macro builds a central index automatically.",
    linksToCode: "Separate from code unless paired with Jira/Bitbucket/GitHub integrations.",
    tradeOff: "Strong for cross-department alignment and roles (Driver, Approver); can drift from PRs and feel heavy for small dev teams.",
  },
  {
    name: "Notion (Decision Log Database)",
    bestFor: "Teams already using Notion for wikis and meeting notes who want flexible custom fields.",
    structure: "Customizable database properties (Status, Owner, Decided On, Review Date, Relations) with board/list/timeline views.",
    linksToCode: "Manual links unless wired via third-party integrations or automations.",
    tradeOff: "Very flexible; teams must design and police the schema themselves to keep statuses and links consistent.",
  },
  {
    name: "GitHub Projects + Linear",
    bestFor: "Execution-focused teams optimizing sprint boards, roadmaps, and automated PR status transitions.",
    structure: "Built for issues and delivery workflows rather than dedicated ADR supersession/review-date lifecycles.",
    linksToCode: "First-class issue, branch, commit, and PR syncing (including magic-word status automation in Linear).",
    tradeOff: "Unbeatable for issue execution; long-lived architectural rationale still usually lives in separate docs or ADR files.",
  },
  {
    name: "Meldora",
    bestFor: "Software teams wanting structured decisions, tasks, specs, and optional read-only GitHub PR links in one workspace.",
    structure: "Built-in question, alternatives, rationale, owner, participants, 7-day review reminders, revision diffs, and Draft → Decided → Superseded chains.",
    linksToCode: "Optional read-only GitHub PR, issue, and deployment references checked per viewer (workspace + GitHub permissions).",
    tradeOff: "Focused list tasks (no boards or roadmaps), no live doc co-editing, no auto issue-to-task sync, and pricing is not yet published (no payment step at signup).",
  },
];

const pickGuide = [
  {
    ifYou: "Already live in GitHub and prefer docs-as-code",
    pick: "Plain Markdown ADRs or Log4brains",
    why: "Zero new SaaS account, PR-native reviews, and full history right alongside source files. Pair with our free ADR template and PR context snippet.",
  },
  {
    ifYou: "Work across legal, product, execs, and engineering in Atlassian",
    pick: "Confluence Decisions / DACI",
    why: "Built-in Page Properties index pages, @mentions, and explicit Driver/Approver roles fit larger cross-functional organizations.",
  },
  {
    ifYou: "Already organize meeting notes and company docs in Notion",
    pick: "Notion decision log database",
    why: "Keep one workspace and relate decision entries directly to project briefs and meeting notes—just designate an owner to keep the schema clean.",
  },
  {
    ifYou: "Need Kanban boards, roadmaps, or automatic PR-to-issue status updates",
    pick: "GitHub Projects or Linear",
    why: "Purpose-built for sprint execution and two-way GitHub automation, which Meldora intentionally does not offer today.",
  },
  {
    ifYou: "Want dedicated decision records linked to tasks, specs, and optional read-only PRs",
    pick: "Meldora",
    why: "Draft/Decided/Superseded chains, review-date reminders, revision diffs, Markdown import (up to 25 records/batch), and strict per-viewer GitHub permission checks work out of the box.",
  },
];

export default function DecisionLogToolsComparisonPage() {
  const site = getSiteUrl();
  const pageUrl = new URL("/compare/decision-log-tools", site).toString();
  const breadcrumbData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: new URL("/", site).toString() },
      { "@type": "ListItem", position: 2, name: "Explore", item: new URL("/explore", site).toString() },
      { "@type": "ListItem", position: 3, name: "Best decision log software compared", item: pageUrl },
    ],
  }).replace(/</g, "\\u003c");
  const articleData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: "Best Decision Log Software for Engineering Teams (2026)",
    description: "An honest, verified comparison of Markdown ADRs in Git, Log4brains, Confluence, Notion, GitHub Projects, Linear, and Meldora.",
    author: { "@type": "Organization", name: "Meldora Team" },
    publisher: { "@type": "Organization", name: "Meldora", url: site.toString() },
    mainEntityOfPage: pageUrl,
    datePublished: PUBLISHED_AT,
    dateModified: PUBLISHED_AT,
  }).replace(/</g, "\\u003c");

  return (
    <PublicLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbData }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleData }} />
      <PageIntro
        label="Comparison"
        title="Best decision log software for engineering teams"
        description="There is no single best tool for every team. Compare six real approaches—from plain Markdown ADRs in Git to Confluence, Notion, GitHub Projects/Linear, and Meldora—using verified features and clear trade-offs."
      />

      <div className="mx-auto max-w-6xl px-5 pb-6 sm:px-6">
        <p className="flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span>By Meldora Team</span>
          <span aria-hidden="true">·</span>
          <span>Published <time dateTime={PUBLISHED_AT}>{formatResourceDate(PUBLISHED_AT)}</time></span>
          <span aria-hidden="true">·</span>
          <span>Full disclosure: Meldora is our product; we highlight where other tools are a better fit.</span>
        </p>
      </div>

      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight">Side-by-side comparison</h2>
          <p className="mt-4 max-w-3xl leading-8 text-muted-foreground">
            The right decision log is the one engineers actually keep updated after a pull request merges. Evaluate each option on structure, code traceability, and maintenance burden.
          </p>
          <div className="mt-8 overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <caption className="sr-only">Comparison of engineering decision log software and approaches</caption>
              <thead className="bg-muted">
                <tr>
                  <th scope="col" className="w-[17%] p-4 font-semibold">Tool / Approach</th>
                  <th scope="col" className="w-[21%] p-4 font-semibold">Best for</th>
                  <th scope="col" className="w-[21%] p-4 font-semibold">Decision structure</th>
                  <th scope="col" className="w-[20%] p-4 font-semibold">Code &amp; PR connection</th>
                  <th scope="col" className="w-[21%] p-4 font-semibold">Main trade-off</th>
                </tr>
              </thead>
              <tbody>
                {tools.map((tool) => (
                  <tr key={tool.name} className={`border-t border-border align-top ${tool.name === "Meldora" ? "bg-accent/35" : ""}`}>
                    <th scope="row" className="p-4 font-semibold text-foreground">{tool.name}</th>
                    <td className="p-4 leading-6 text-muted-foreground">{tool.bestFor}</td>
                    <td className="p-4 leading-6 text-muted-foreground">{tool.structure}</td>
                    <td className="p-4 leading-6 text-muted-foreground">{tool.linksToCode}</td>
                    <td className="p-4 leading-6 text-muted-foreground">{tool.tradeOff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs leading-6 text-muted-foreground">
            Feature summaries reflect official documentation reviewed on December 29, 2026. Vendor capabilities and pricing change—verify directly on each provider’s site before standardizing.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
        <h2 className="text-3xl font-semibold tracking-tight">How to pick in 60 seconds</h2>
        <p className="mt-3 max-w-2xl leading-7 text-muted-foreground">
          Match the tool to where your team already debates and reviews changes—don’t adopt a new workspace unless it removes real friction.
        </p>
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {pickGuide.map((item) => (
            <article key={item.ifYou} className="flex flex-col rounded-xl border border-border bg-card p-6">
              <p className="text-xs font-semibold text-primary">If you…</p>
              <h3 className="mt-2 font-semibold leading-snug text-foreground">{item.ifYou}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{item.why}</p>
              <p className="mt-auto border-t border-border pt-3 text-xs font-semibold text-foreground">
                Start with: {item.pick}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-border bg-card">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-6 md:grid-cols-2 md:gap-16">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Free starting points (no signup required)</h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              Before adopting any dedicated decision log software, try keeping a lightweight record for your next two consequential technical choices using our free templates:
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <ExploreLink href="/templates/decision-log">Engineering decision log template (Markdown &amp; CSV)</ExploreLink>
              <ExploreLink href="/guides/architecture-decision-record-template">Architecture decision record (ADR) template &amp; examples</ExploreLink>
              <ExploreLink href="/guides/link-decisions-to-pull-requests">PR decision context snippet &amp; review workflow</ExploreLink>
            </div>
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Where Meldora fits alongside your stack</h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              Many teams keep sprint execution in GitHub Projects or Linear and start with Meldora solely for structured decisions (with revision diffs, review reminders, and supersession chains) plus linked specs and optional read-only PR references.
            </p>
            <p className="mt-3 leading-7 text-muted-foreground">
              You can import up to 25 Markdown ADR files at once to test a real project, and export any record or project log back to Markdown anytime.
            </p>
            <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
              <ExploreLink href="/compare/github-projects">Meldora vs GitHub Projects</ExploreLink>
              <ExploreLink href="/features/decision-log">Explore Meldora’s decision log</ExploreLink>
              <Link href="/signup" className="text-sm font-medium text-primary underline underline-offset-4">Create a workspace</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
          <h2 className="text-lg font-semibold">Official sources</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
            <li><a className="text-primary underline underline-offset-4" href="https://github.com/thomvaill/log4brains" target="_blank" rel="noreferrer">Log4brains (GitHub — Apache 2.0 open source)</a></li>
            <li><a className="text-primary underline underline-offset-4" href="https://www.atlassian.com/software/confluence/templates/decision/" target="_blank" rel="noreferrer">Atlassian Confluence: Decision template &amp; blueprint</a></li>
            <li><a className="text-primary underline underline-offset-4" href="https://www.notion.com/templates/category/decision-log" target="_blank" rel="noreferrer">Notion: Decision log templates &amp; databases</a></li>
            <li><a className="text-primary underline underline-offset-4" href="https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects" target="_blank" rel="noreferrer">GitHub Docs: About Projects</a></li>
            <li><a className="text-primary underline underline-offset-4" href="https://linear.app/docs/github" target="_blank" rel="noreferrer">Linear Docs: GitHub integration</a></li>
          </ul>
        </div>
      </section>
    </PublicLayout>
  );
}
