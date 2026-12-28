import Link from "next/link";
import { PublicLayout } from "@/components/marketing/public-layout";
import { ExploreLink } from "@/components/marketing/page-intro";
import { CopyTemplateBox } from "@/components/marketing/copy-template-box";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { formatResourceDate } from "@/lib/resources";
import { getSiteUrl } from "@/lib/seo";

const PUBLISHED_AT = "2026-12-12";
const UPDATED_AT = "2026-12-28";

export const metadata = marketingMetadata(
  "Link Engineering Decisions to Pull Requests",
  "Connect GitHub pull requests to the engineering decisions behind them using a copyable PR template snippet, worked Redis caching example, and clear code-review habits.",
  "/guides/link-decisions-to-pull-requests",
);

const prContextSnippet = `## Decision context\n- Decision record: [Link or ID, e.g. DEC-014 / ADR-009]\n- Question answered: [Why this change exists]\n- Alternatives rejected: [Option not chosen and why]\n- Related task / spec: [Link to specification or task]\n- Review date / trade-off: [What to revisit later, if temporary]`;

export default function LinkDecisionsGuidePage() {
  const site = getSiteUrl();
  const pageUrl = new URL("/guides/link-decisions-to-pull-requests", site).toString();
  const breadcrumbData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: new URL("/", site).toString() },
      { "@type": "ListItem", position: 2, name: "Guides and templates", item: new URL("/guides", site).toString() },
      { "@type": "ListItem", position: 3, name: "Link engineering decisions to pull requests", item: pageUrl },
    ],
  }).replace(/</g, "\\u003c");
  const articleData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: "How to link engineering decisions to pull requests",
    description: "Practical code-review workflow and copyable PR template snippet for connecting GitHub pull requests to engineering decision records.",
    author: { "@type": "Organization", name: "Meldora Team" },
    publisher: { "@type": "Organization", name: "Meldora", url: site.toString() },
    mainEntityOfPage: pageUrl,
    datePublished: PUBLISHED_AT,
    dateModified: UPDATED_AT,
  }).replace(/</g, "\\u003c");

  return <PublicLayout>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbData }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleData }} />
    <article className="mx-auto max-w-4xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
      <p className="text-sm font-medium text-primary">Guide</p>
      <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">How to link engineering decisions to pull requests</h1>
      <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">A pull request shows what code changed; a decision record preserves the constraints and rejected alternatives that justified it. Linking the two gives code reviewers—and anyone running <code className="rounded bg-muted px-1.5 py-0.5 text-sm">git blame</code> six months later—the complete picture.</p>
      <p className="mt-4 flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
        <span>By Meldora Team</span>
        <span aria-hidden="true">·</span>
        <span>Published <time dateTime={PUBLISHED_AT}>{formatResourceDate(PUBLISHED_AT)}</time></span>
        <span aria-hidden="true">·</span>
        <span>Updated <time dateTime={UPDATED_AT}>{formatResourceDate(UPDATED_AT)}</time></span>
      </p>
      <nav aria-label="On this page" className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-y border-border py-5 text-sm"><a className="text-primary underline-offset-4 hover:underline" href="#problem">Problem solved</a><a className="text-primary underline-offset-4 hover:underline" href="#workflow">5-step workflow</a><a className="text-primary underline-offset-4 hover:underline" href="#example">PR example &amp; snippet</a><a className="text-primary underline-offset-4 hover:underline" href="#meldora">Linking in Meldora</a></nav>

      <section id="problem" className="scroll-mt-6 pt-14">
        <h2 className="text-3xl font-semibold tracking-tight">The problem: reviewers approve diffs without seeing the trade-off</h2>
        <p className="mt-5 leading-8 text-muted-foreground">When a pull request introduces a new dependency, cache layer, or schema change without referencing the decision behind it, reviewers either spend hours relitigating settled questions in PR comments or rubber-stamp a change whose real constraint they never saw.</p>
        <p className="mt-4 leading-8 text-muted-foreground">You do not need a decision link on every bugfix or typo PR. Reserve links for choices that alter system behavior, add operational cost, or narrow future options.</p>
      </section>

      <section id="workflow" className="scroll-mt-6 pt-14">
        <h2 className="text-3xl font-semibold tracking-tight">A 5-step review workflow</h2>
        <ol className="mt-6 list-decimal space-y-5 pl-5 leading-8 text-muted-foreground">
          <li><strong className="text-foreground">Record the decision before opening the PR.</strong> Capture the question, constraints, alternatives rejected, and chosen outcome. Start with the <Link href="/guides/architecture-decision-record-template" className="text-primary underline underline-offset-4">ADR template</Link> if the change is architectural.</li>
          <li><strong className="text-foreground">Link the implementation task and spec.</strong> Tie the decision to concrete acceptance criteria so the reviewer knows what “done” looks like.</li>
          <li><strong className="text-foreground">Paste the decision context block in the PR body.</strong> Keep GitHub reviewers self-sufficient without forcing them to leave the diff for basic rationale.</li>
          <li><strong className="text-foreground">Connect the PR to the decision record.</strong> Store the link in your workspace so anyone starting from the decision sees the exact implementation PRs.</li>
          <li><strong className="text-foreground">Update if review changes direction.</strong> If feedback alters the design before merge, edit the Draft decision—or create a replacement if the old choice was already Decided.</li>
        </ol>
      </section>

      <section id="example" className="scroll-mt-6 pt-14">
        <h2 className="text-3xl font-semibold tracking-tight">Worked example: caching catalog reads with Redis</h2>
        <p className="mt-3 text-sm text-muted-foreground">An illustrative example of tying a performance PR back to its constraints, plus a copyable snippet for your <code className="rounded bg-muted px-1 py-0.5 text-xs">.github/pull_request_template.md</code>.</p>
        <div className="mt-6 space-y-5 border-l-2 border-primary pl-6">
          <div><h3 className="font-semibold">Decision</h3><p className="mt-1 leading-7 text-muted-foreground">Cache public product catalog responses for 60 seconds in Redis instead of adding PostgreSQL read replicas first, accepting brief staleness after catalog edits in exchange for lower operational overhead.</p></div>
          <div><h3 className="font-semibold">Task and spec</h3><p className="mt-1 leading-7 text-muted-foreground">Task: “Add 60s Redis cache to GET /catalog.” Spec lists cache key format, invalidation on price updates, and fallback behavior when Redis is unavailable.</p></div>
          <div><h3 className="font-semibold">Pull request #218</h3><p className="mt-1 leading-7 text-muted-foreground">Includes the short context block below and links back to the decision so future engineers understand why price updates invalidate keys explicitly instead of relying on TTL alone.</p></div>
        </div>
        <CopyTemplateBox label="Pull request decision context snippet" content={prContextSnippet} />
      </section>

      <section id="meldora" className="scroll-mt-6 pt-14">
        <h2 className="text-3xl font-semibold tracking-tight">Link a pull request inside Meldora</h2>
        <p className="mt-5 leading-8 text-muted-foreground">Once a workspace admin installs the GitHub App on selected repositories and connects a repo, each viewer authorizes their own GitHub account via OAuth. From the repository’s Pull Requests tab, select a task or decision and link the PR directly.</p>
        <p className="mt-4 leading-8 text-muted-foreground">Repository access is read-only and checked on every view against both workspace membership and the viewer’s current GitHub permission. Linking stores a reference inside Meldora—it never edits GitHub pull requests or silently flips task status (merged PRs only prompt a member to review and save).</p>
        <div className="mt-7 flex flex-wrap gap-x-8 gap-y-4"><ExploreLink href="/integrations/github">Explore the GitHub integration</ExploreLink><ExploreLink href="/blog/technical-decisions-to-implementation">Fix design-doc drift during code review</ExploreLink><ExploreLink href="/compare/github-projects">Compare GitHub Projects and Meldora</ExploreLink></div>
      </section>
    </article>
  </PublicLayout>;
}
