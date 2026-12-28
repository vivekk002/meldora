import Link from "next/link";
import { PublicLayout } from "@/components/marketing/public-layout";
import { ExploreLink } from "@/components/marketing/page-intro";
import { CopyTemplateBox } from "@/components/marketing/copy-template-box";
import { Badge } from "@/components/ui/badge";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { formatResourceDate } from "@/lib/resources";
import { getSiteUrl } from "@/lib/seo";

const PUBLISHED_AT = "2026-12-12";
const UPDATED_AT = "2026-12-28";

export const metadata = marketingMetadata(
  "Architecture Decision Record Template & Examples",
  "Copy a free Markdown ADR template (.md download included) and study two worked examples on session authentication and superseding an accepted architecture choice.",
  "/guides/architecture-decision-record-template",
);

const template = `# ADR: [Short title]\n\nStatus: [Proposed / Accepted / Superseded]\nDate: [YYYY-MM-DD]\nDecision owner: [Name or team]\n\n## Context\n[What problem are we solving? What constraints matter?]\n\n## Alternatives considered\n- [Option A and its trade-offs]\n- [Option B and its trade-offs]\n\n## Decision\n[What did we decide?]\n\n## Rationale\n[Why did we choose this option?]\n\n## Consequences\n[What becomes easier, harder, or needs follow-up?]\n\n## Related work\n[Links to relevant tasks, documents and pull requests]\n\n## Superseded by\n[Link to a replacement decision, if applicable]`;

export default function AdrGuidePage() {
  const site = getSiteUrl();
  const pageUrl = new URL("/guides/architecture-decision-record-template", site).toString();
  const breadcrumbData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: new URL("/", site).toString() },
      { "@type": "ListItem", position: 2, name: "Guides and templates", item: new URL("/guides", site).toString() },
      { "@type": "ListItem", position: 3, name: "Architecture decision record template", item: pageUrl },
    ],
  }).replace(/</g, "\\u003c");
  const articleData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: "Architecture decision record template and examples",
    description: "Free Markdown ADR template and two worked authentication examples showing trade-offs and supersession.",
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
      <p className="text-sm font-medium text-primary">Guide &amp; template</p>
      <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">Architecture decision record template and examples</h1>
      <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">An architecture decision record (ADR) documents one consequential technical design choice—its problem, options considered, outcome, and consequences—so future engineers understand why a system works the way it does.</p>
      <p className="mt-4 flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
        <span>By Meldora Team</span>
        <span aria-hidden="true">·</span>
        <span>Published <time dateTime={PUBLISHED_AT}>{formatResourceDate(PUBLISHED_AT)}</time></span>
        <span aria-hidden="true">·</span>
        <span>Updated <time dateTime={UPDATED_AT}>{formatResourceDate(UPDATED_AT)}</time></span>
      </p>
      <div className="mt-6 rounded-xl border border-border bg-card p-5 text-sm leading-6 text-muted-foreground">
        <p className="font-semibold text-foreground">ADR vs. decision log — which do you need?</p>
        <p className="mt-1">Use an <strong className="text-foreground">ADR</strong> when one deep technical choice needs structured trade-off analysis. Use a <Link href="/templates/decision-log" className="text-primary underline underline-offset-4">decision log table</Link> to index all product, API, and engineering decisions in one scannable sheet.</p>
      </div>
      <nav aria-label="On this page" className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-y border-border py-5 text-sm"><a className="text-primary underline-offset-4 hover:underline" href="#problem">Problem solved</a><a className="text-primary underline-offset-4 hover:underline" href="#template">Copyable template</a><a className="text-primary underline-offset-4 hover:underline" href="#example">Worked examples</a><a className="text-primary underline-offset-4 hover:underline" href="#maintain">Keeping ADRs current</a></nav>

      <section id="problem" className="scroll-mt-6 pt-14">
        <h2 className="text-3xl font-semibold tracking-tight">The problem ADRs solve</h2>
        <p className="mt-5 leading-8 text-muted-foreground">When architecture choices live only in meeting notes or memory, new teammates assume awkward constraints are accidental—and accidentally undo them or burn a week re-evaluating rejected options. A short ADR captures the exact boundary conditions that mattered on the day the choice was made.</p>
        <p className="mt-4 leading-8 text-muted-foreground">Skip ADRs for routine refactors or minor library bumps. Reserve them for choices that are costly to reverse, affect multiple services, change security posture, or introduce new operational overhead. For background on organizing a repository of ADRs, see the <a className="text-primary underline underline-offset-4" href="https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html" target="_blank" rel="noreferrer">AWS guide to ADRs</a>.</p>
      </section>

      <section id="template" className="scroll-mt-6 pt-14">
        <h2 className="text-3xl font-semibold tracking-tight">Copyable Markdown ADR template</h2>
        <p className="mt-4 leading-8 text-muted-foreground">Copy or download the file below into your repository’s <code className="rounded bg-muted px-1.5 py-0.5 text-sm">docs/adr/</code> folder, or import up to 25 Markdown records directly into Meldora as drafts.</p>
        <CopyTemplateBox label="Architecture decision record template" content={template} fileName="adr-template.md" />
      </section>

      <section id="example" className="scroll-mt-6 pt-14">
        <h2 className="text-3xl font-semibold tracking-tight">Two worked examples: session auth &amp; superseding an ADR</h2>
        <p className="mt-3 text-sm text-muted-foreground">Illustrative examples demonstrating concrete trade-offs and clean supersession when requirements evolve.</p>
        <div className="mt-6 space-y-8">
          <div className="space-y-5 rounded-xl border border-border bg-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3"><h3 className="text-lg font-semibold">ADR-004: Store web sessions in PostgreSQL with HTTP-only cookies</h3><Badge variant="outline">Superseded by ADR-009</Badge></div>
            <div className="space-y-4 border-l-2 border-border pl-5 text-sm leading-7 text-muted-foreground">
              <div><h4 className="font-semibold text-foreground">Context</h4><p className="mt-1">A single web application serves browser clients on one domain. The team needs immediate session revocation on sign-out without running an extra cache cluster.</p></div>
              <div><h4 className="font-semibold text-foreground">Alternatives considered</h4><p className="mt-1">Stateless signed JWTs (no DB lookup, but harder to revoke immediately before expiry) vs. opaque server-side session rows referenced by an HTTP-only cookie (simple revocation, adds one indexed lookup per request).</p></div>
              <div><h4 className="font-semibold text-foreground">Decision and rationale</h4><p className="mt-1">Use HTTP-only cookies backed by PostgreSQL session rows. At launch traffic, the lookup latency is negligible and instant revocation simplifies security incidents.</p></div>
              <div><h4 className="font-semibold text-foreground">Consequences</h4><p className="mt-1">A scheduled job must prune expired sessions, and every API endpoint shares database connectivity with the session store.</p></div>
            </div>
          </div>
          <div className="space-y-5 rounded-xl border border-border bg-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3"><h3 className="text-lg font-semibold">ADR-009: Move session issuance to a managed SSO identity provider</h3><Badge variant="success">Accepted</Badge></div>
            <div className="space-y-4 border-l-2 border-primary pl-5 text-sm leading-7 text-muted-foreground">
              <div><h4 className="font-semibold text-foreground">Context</h4><p className="mt-1">Enterprise customers request SAML SSO, MFA enforcement, and shared sign-in across separate web subdomains—capabilities outside the original single-domain constraints of ADR-004.</p></div>
              <div><h4 className="font-semibold text-foreground">Decision and rationale</h4><p className="mt-1">Delegate authentication and session token rotation to a managed identity provider while keeping authorization roles in PostgreSQL. Mark ADR-004 as superseded and link ADR-009 as its replacement.</p></div>
              <div><h4 className="font-semibold text-foreground">Consequences</h4><p className="mt-1">Sign-in now depends on the external identity provider’s availability, and local user provisioning must stay synchronized with verified email changes.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section id="maintain" className="scroll-mt-6 pt-14">
        <h2 className="text-3xl font-semibold tracking-tight">How to keep ADRs trustworthy after launch</h2>
        <ul className="mt-5 list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
          <li>Write down concrete drawbacks—an ADR that lists only upsides reads like a pitch deck, not an engineering record.</li>
          <li>Assign an owner and a review date whenever the choice depends on temporary scale, cost, or migration constraints.</li>
          <li>When assumptions break, add a new accepted ADR and link the old one as superseded instead of overwriting history.</li>
          <li>Link each ADR directly to its implementing tasks and pull requests so reviewers check the reasoning without leaving their flow.</li>
        </ul>
        <p className="mt-5 leading-8 text-muted-foreground">Teams can store ADRs in Git, a <Link href="/templates/decision-log" className="text-primary underline underline-offset-4">scannable decision log table</Link>, or <Link href="/features/decision-log" className="text-primary underline underline-offset-4">Meldora’s decision log</Link>—which tracks Draft, Decided, and Superseded records with revision history, review reminders, and Markdown import/export.</p>
        <div className="mt-7 flex flex-wrap gap-x-8 gap-y-4"><ExploreLink href="/templates/decision-log">Get the decision log table (MD &amp; CSV)</ExploreLink><ExploreLink href="/guides/link-decisions-to-pull-requests">Link decisions to pull requests</ExploreLink><ExploreLink href="/blog/track-outdated-decisions-before-they-bite">Catch outdated ADRs before they mislead</ExploreLink></div>
      </section>
    </article>
  </PublicLayout>;
}
