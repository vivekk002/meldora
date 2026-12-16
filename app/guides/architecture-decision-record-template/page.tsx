import Link from "next/link";
import { PublicLayout } from "@/components/marketing/public-layout";
import { ExploreLink } from "@/components/marketing/page-intro";
import { CopyTemplateBox } from "@/components/marketing/copy-template-box";
import { Badge } from "@/components/ui/badge";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { getSiteUrl } from "@/lib/seo";

export const metadata = marketingMetadata(
  "Architecture Decision Record Template & Examples",
  "Learn what an architecture decision record is, copy a free Markdown ADR template (.md download included), and study two worked examples with supersession.",
  "/guides/architecture-decision-record-template",
);

const template = `# ADR: [Short title]\n\nStatus: [Proposed / Accepted / Superseded]\nDate: [YYYY-MM-DD]\nDecision owner: [Name or team]\n\n## Context\n[What problem are we solving? What constraints matter?]\n\n## Alternatives considered\n- [Option A and its trade-offs]\n- [Option B and its trade-offs]\n\n## Decision\n[What did we decide?]\n\n## Rationale\n[Why did we choose this option?]\n\n## Consequences\n[What becomes easier, harder, or needs follow-up?]\n\n## Related work\n[Links to relevant tasks, documents and pull requests]\n\n## Superseded by\n[Link to a replacement decision, if applicable]`;

export default function AdrGuidePage() {
  const site = getSiteUrl();
  const breadcrumbData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: new URL("/", site).toString() },
      { "@type": "ListItem", position: 2, name: "Guides and templates", item: new URL("/guides", site).toString() },
      { "@type": "ListItem", position: 3, name: "Architecture decision record template", item: new URL("/guides/architecture-decision-record-template", site).toString() },
    ],
  }).replace(/</g, "\\u003c");

  return <PublicLayout>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbData }} />
    <article className="mx-auto max-w-4xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
    <p className="text-sm font-medium text-primary">Guide</p>
    <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">Architecture decision record template and examples</h1>
    <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">An architecture decision record (ADR) is a short document capturing a consequential technical choice, its context, the alternatives considered, and its consequences. Use this template to preserve architectural reasoning for future teammates.</p>
    <div className="mt-6 rounded-xl border border-border bg-card p-5 text-sm leading-6 text-muted-foreground">
      <p className="font-semibold text-foreground">What is an ADR vs. a decision log?</p>
      <p className="mt-1">An <strong className="text-foreground">ADR</strong> captures one significant system architecture choice in detail. A <Link href="/templates/decision-log" className="text-primary underline underline-offset-4">decision log</Link> indexes all important product and engineering choices in a single scannable table.</p>
    </div>
    <nav aria-label="On this page" className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-y border-border py-5 text-sm"><a className="text-primary underline-offset-4 hover:underline" href="#when-to-write">When to write an ADR</a><a className="text-primary underline-offset-4 hover:underline" href="#template">Template</a><a className="text-primary underline-offset-4 hover:underline" href="#example">Worked example</a><a className="text-primary underline-offset-4 hover:underline" href="#maintain">Keeping records useful</a></nav>
    <section id="when-to-write" className="scroll-mt-6 pt-14"><h2 className="text-3xl font-semibold tracking-tight">When should you write an ADR?</h2><p className="mt-5 leading-8 text-muted-foreground">Write one when a technical choice has meaningful consequences for the system or would be costly to revisit: for example, choosing a data store, setting a service boundary or deciding how files are stored. Keep smaller, routine implementation choices proportionate to their impact.</p><p className="mt-4 leading-8 text-muted-foreground">A decision log is the collection of those records. Not every team decision is architectural, so your team may keep a broader log alongside its ADRs. The <a className="text-primary underline underline-offset-4" href="https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html" target="_blank" rel="noreferrer">AWS guide to ADRs</a> describes how individual records form a decision log.</p></section>
    <section id="template" className="scroll-mt-6 pt-14"><h2 className="text-3xl font-semibold tracking-tight">Copyable ADR template</h2><p className="mt-4 leading-8 text-muted-foreground">Copy or download the Markdown file and adapt these fields to your team. A short, specific record is more useful than a long template with empty sections.</p><CopyTemplateBox label="Architecture decision record template" content={template} fileName="adr-template.md" /></section>
    <section id="example" className="scroll-mt-6 pt-14"><h2 className="text-3xl font-semibold tracking-tight">Two worked examples: storing files &amp; superseding a choice</h2><p className="mt-3 text-sm text-muted-foreground">Illustrative examples showing alternatives, trade-offs, and lifecycle supersession.</p>
      <div className="mt-6 space-y-8">
        <div className="space-y-5 rounded-xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3"><h3 className="text-lg font-semibold">Example 1 — ADR-004: Store uploaded project files in the database</h3><Badge variant="outline">Superseded by ADR-009</Badge></div>
          <div className="space-y-4 border-l-2 border-border pl-5 text-sm leading-7 text-muted-foreground">
            <div><h4 className="font-semibold text-foreground">Context</h4><p className="mt-1">A small team needs to make uploaded documents available to workspace members. Files are capped at 10 MiB, and the team wants a simple initial deployment with fewer external services.</p></div>
            <div><h4 className="font-semibold text-foreground">Alternatives considered</h4><p className="mt-1">Store files in the PostgreSQL database alongside workspace rows, or configure a dedicated object storage bucket with signed URLs. Database storage simplifies deployment; object storage separates binary growth from database backups.</p></div>
            <div><h4 className="font-semibold text-foreground">Decision and rationale</h4><p className="mt-1">Choose database storage for the first release to reduce operational setup while validating workspace usage.</p></div>
            <div><h4 className="font-semibold text-foreground">Consequences</h4><p className="mt-1">Database backups grow with file uploads. Plan a clear migration path when upload volume warrants dedicated object storage.</p></div>
          </div>
        </div>
        <div className="space-y-5 rounded-xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3"><h3 className="text-lg font-semibold">Example 2 — ADR-009: Migrate uploaded files to object storage</h3><Badge variant="success">Accepted</Badge></div>
          <div className="space-y-4 border-l-2 border-primary pl-5 text-sm leading-7 text-muted-foreground">
            <div><h4 className="font-semibold text-foreground">Context</h4><p className="mt-1">Six months later, upload volume triples backup duration. The earlier constraints documented in ADR-004 no longer hold.</p></div>
            <div><h4 className="font-semibold text-foreground">Decision and rationale</h4><p className="mt-1">Store new uploads in object storage while keeping signed download metadata in PostgreSQL. Link ADR-009 as the replacement for ADR-004 and attach the migration task and pull request (#142) so reviewers trace the full change.</p></div>
            <div><h4 className="font-semibold text-foreground">Consequences</h4><p className="mt-1">Backups shrink immediately; teams must configure bucket permissions and run a backfill job for older attachments.</p></div>
          </div>
        </div>
      </div>
    </section>
    <section id="maintain" className="scroll-mt-6 pt-14"><h2 className="text-3xl font-semibold tracking-tight">Keep decision records useful</h2><ul className="mt-5 list-disc space-y-3 pl-5 leading-7 text-muted-foreground"><li>Record the trade-offs, including the drawbacks of the chosen option.</li><li>Link supporting documents and implementation work so readers can follow the context.</li><li>When a decision changes, connect the old record to the replacement instead of erasing the history.</li><li>Review records when the assumptions or constraints behind them change.</li></ul><p className="mt-5 leading-8 text-muted-foreground">Before accepting a record, ask someone who missed the discussion whether the problem and the chosen option make sense. Check that the rationale explains why the alternatives were less suitable under the stated constraints. Capture unresolved risks and follow-up work rather than describing the decision as risk-free.</p><p className="mt-4 leading-8 text-muted-foreground">Teams can keep ADRs in a repository, a <Link href="/templates/decision-log" className="text-primary underline underline-offset-4">shared decision log table</Link>, or a connected workspace. <Link href="/features/decision-log" className="text-primary underline underline-offset-4">Meldora’s decision log</Link> supports Draft, Decided, and Superseded states linked directly to tasks, documents, and accessible GitHub pull requests.</p><div className="mt-7 flex flex-wrap gap-x-8 gap-y-4"><ExploreLink href="/templates/decision-log">Get the engineering decision log template</ExploreLink><ExploreLink href="/guides/link-decisions-to-pull-requests">Link decisions to pull requests</ExploreLink><ExploreLink href="/blog/how-to-write-engineering-decision-log">Read how to write an engineering decision log</ExploreLink><ExploreLink href="/integrations/github">See how Meldora connects GitHub</ExploreLink></div></section>
  </article></PublicLayout>;
}
