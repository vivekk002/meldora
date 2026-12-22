import { auth } from "@/lib/auth";
import { templatePath, templateSignup } from "@/lib/decision-template";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/components/marketing/public-layout";
import { ExploreLink } from "@/components/marketing/page-intro";
import { CopyTemplateBox } from "@/components/marketing/copy-template-box";
import { TrackedCtaLink } from "@/components/marketing/tracked-cta-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { getSiteUrl } from "@/lib/seo";

export const metadata = marketingMetadata(
  "Engineering Decision Log Template (Markdown & CSV)",
  "Copy a free engineering decision log template in Markdown or download the CSV, with two worked software examples and guidance on ADRs vs. decision logs.",
  "/templates/decision-log",
);

const markdownTemplate = `# Engineering Decision Log

| ID | Date | Title | Status | Owner | Question & Alternatives | Decision & Rationale | Related Work | Supersedes |
|---|---|---|---|---|---|---|---|---|
| DEC-001 | YYYY-MM-DD | [Short title] | Draft | [Name] | [Question + options rejected] | [Chosen outcome + trade-offs] | [Task / Doc / PR link] | — |
| DEC-002 | YYYY-MM-DD | [Short title] | Decided | [Name] | [Question + options rejected] | [Chosen outcome + trade-offs] | [Task / Doc / PR link] | — |
| DEC-003 | YYYY-MM-DD | [Replacement title] | Decided | [Name] | [What changed] | [Updated direction + impact] | [Task / Doc / PR link] | DEC-002 |`;

const csvTemplate = [
  "ID,Date,Title,Status,Owner,Question,Alternatives Considered,Decision,Rationale,Review Date,Related Work,Supersedes",
  'DEC-001,2026-10-14,"Choose document storage approach",Decided,"Maya Chen","Where should uploaded project files be stored?","Database BLOBs; Object storage","Store uploads in object storage with signed metadata in PostgreSQL","Keeps database backups fast while isolating large binaries; requires S3 bucket setup.","2027-04-14","Task: Implement uploads; PR #142",""',
  'DEC-002,2026-11-02,"Process GitHub webhooks via retry queue",Draft,"Daniel Brooks","How should delayed or failed webhook deliveries be handled?","Synchronous inline handlers; Durable retry queue","Queue webhook deliveries with exponential backoff and idempotency keys","Prevents transient timeouts from dropping PR status updates.","2027-02-01","Task: Webhook worker",""',
].join("\n");

const columns = [
  { name: "ID & Title", purpose: "Stable identifier (for cross-referencing in PRs and docs) plus a clear, outcome-oriented summary." },
  { name: "Status", purpose: "Whether the record is Draft (still open), Decided (current team direction), or Superseded (replaced later)." },
  { name: "Owner & Review Date", purpose: "Who keeps the record current and when the team should revisit the underlying assumptions." },
  { name: "Question & Alternatives", purpose: "The question that needed an answer and the credible options the team did not pick." },
  { name: "Decision & Rationale", purpose: "The chosen approach, the deciding constraints, and any accepted trade-offs or follow-up cost." },
  { name: "Related Work & Supersedes", purpose: "Links to the implementing task, pull request, requirements doc, or earlier decision it replaces." },
];

export default async function DecisionLogTemplatePage() {
  const signedIn = Boolean((await auth())?.user);
  const destination = signedIn ? templatePath : templateSignup;
  const site = getSiteUrl();
  const breadcrumbData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: new URL("/", site).toString() },
      { "@type": "ListItem", position: 2, name: "Guides and templates", item: new URL("/guides", site).toString() },
      { "@type": "ListItem", position: 3, name: "Engineering decision log template", item: new URL("/templates/decision-log", site).toString() },
    ],
  }).replace(/</g, "\\u003c");

  return (
    <PublicLayout signedIn={signedIn}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbData }} />
      <article className="mx-auto max-w-4xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
        <p className="text-sm font-medium text-primary">Template</p>
        <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
          Engineering decision log template (Markdown and CSV)
        </h1>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">
          An engineering decision log is a scannable index of a software team’s consequential choices, tracking who decided what, which options were rejected, and what work implemented it. Copy the Markdown table or download the CSV below without signing in.
        </p>

        <Button asChild className="mt-5"><TrackedCtaLink href={destination} location="template_intro">Use this template</TrackedCtaLink></Button>
        <p className="mt-2 text-sm text-muted-foreground">Open an editable example in your project. Save it when you’re ready.</p>
        <nav aria-label="On this page" className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-y border-border py-5 text-sm">
          <a className="text-primary underline-offset-4 hover:underline" href="#columns">Recommended fields</a>
          <a className="text-primary underline-offset-4 hover:underline" href="#copy-template">Copy or download</a>
          <a className="text-primary underline-offset-4 hover:underline" href="#examples">Worked examples</a>
          <a className="text-primary underline-offset-4 hover:underline" href="#vs-adr">Decision log vs. ADR</a>
          <a className="text-primary underline-offset-4 hover:underline" href="#meldora">Use in Meldora</a>
        </nav>

        <section id="columns" className="scroll-mt-6 pt-14">
          <h2 className="text-3xl font-semibold tracking-tight">What belongs in an engineering decision log</h2>
          <p className="mt-4 leading-8 text-muted-foreground">
            Unlike generic project spreadsheets that only record “what we decided,” an engineering log needs just enough context so a teammate six months later does not re-open the same debate or break an implicit constraint.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {columns.map((col) => (
              <div key={col.name} className="rounded-xl border border-border bg-card p-5">
                <h3 className="font-semibold text-foreground">{col.name}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{col.purpose}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="copy-template" className="scroll-mt-6 pt-14">
          <h2 className="text-3xl font-semibold tracking-tight">Copyable Markdown table and CSV template</h2>
          <p className="mt-4 leading-8 text-muted-foreground">
            Paste the Markdown table straight into GitHub, Notion, or your team repository wiki, or download the CSV to open in Excel or Google Sheets.
          </p>
          <CopyTemplateBox
            label="Engineering decision log table"
            content={markdownTemplate}
            fileName="engineering-decision-log.md"
            csvContent={csvTemplate}
            csvFileName="engineering-decision-log.csv"
          />
        </section>

        <section id="examples" className="scroll-mt-6 pt-14">
          <h2 className="text-3xl font-semibold tracking-tight">Two worked engineering examples</h2>
          <p className="mt-3 text-sm text-muted-foreground">Illustrative software-team examples showing settled decisions, trade-offs, and supersession.</p>

          <div className="mt-6 space-y-6">
            <div className="space-y-4 rounded-xl border border-border bg-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div>
                  <p className="text-xs tabular-nums text-muted-foreground">DEC-014 · Effective Oct 14, 2026 · Review Apr 14, 2027</p>
                  <h3 className="mt-1 text-lg font-semibold">Process GitHub webhooks through a durable retry queue</h3>
                </div>
                <Badge variant="success">Decided</Badge>
              </div>
              <dl className="space-y-3 text-sm leading-6">
                <div>
                  <dt className="font-semibold text-foreground">Question</dt>
                  <dd className="mt-1 text-muted-foreground">Should GitHub webhook updates be written inline during the HTTP request or queued for asynchronous processing?</dd>
                </div>
                <div>
                  <dt className="font-semibold text-foreground">Alternatives considered</dt>
                  <dd className="mt-1 text-muted-foreground">Inline HTTP database writes (simpler, but vulnerable to cold-start timeouts and duplicate deliveries) vs. durable retry queue with delivery ID deduplication.</dd>
                </div>
                <div className="rounded-lg border border-primary/25 border-l-4 border-l-primary bg-accent/40 p-3.5">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-primary">Decision &amp; rationale</dt>
                  <dd className="mt-1 font-medium text-foreground">Verify signatures synchronously, store the delivery ID, and queue processing with exponential backoff so transient database slowdowns do not lose events.</dd>
                </div>
                <div>
                  <dt className="font-semibold text-foreground">Related work</dt>
                  <dd className="mt-1 text-muted-foreground">Implementation task: Webhook recovery queue · Pull request: #142</dd>
                </div>
              </dl>
            </div>

            <div className="space-y-4 rounded-xl border border-border bg-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div>
                  <p className="text-xs tabular-nums text-muted-foreground">DEC-018 → Replaced by DEC-021</p>
                  <h3 className="mt-1 text-lg font-semibold">Move document uploads from database storage to object storage</h3>
                </div>
                <Badge variant="outline">Superseded</Badge>
              </div>
              <p className="text-sm leading-6 text-muted-foreground">
                <strong className="text-foreground">Why keep superseded rows?</strong> In early 2026, <code className="rounded bg-muted px-1 py-0.5 text-xs">DEC-018</code> chose database storage to ship faster. When attachment volume grew, the team created <code className="rounded bg-muted px-1 py-0.5 text-xs">DEC-021</code> (object storage with signed URLs) and marked <code className="rounded bg-muted px-1 py-0.5 text-xs">DEC-018</code> as superseded instead of deleting it—so new engineers know why legacy migration scripts still exist.
              </p>
            </div>
          </div>
        </section>

        <section id="vs-adr" className="scroll-mt-6 pt-14">
          <h2 className="text-3xl font-semibold tracking-tight">Decision log vs. Architecture Decision Record (ADR)</h2>
          <p className="mt-4 leading-8 text-muted-foreground">
            A <strong className="text-foreground">decision log</strong> is the lightweight index across all consequential team decisions—product behavior changes, API policies, integrations, and architecture choices—so anyone can scan what is settled or superseded. An <Link href="/guides/architecture-decision-record-template" className="text-primary underline underline-offset-4">Architecture Decision Record (ADR)</Link> is a longer-form write-up reserved for deeper technical design choices with significant system consequences.
          </p>
          <p className="mt-4 leading-8 text-muted-foreground">
            Many teams keep one decision log index and link out to full ADRs only when a topic needs multi-section trade-off analysis.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
            <ExploreLink href="/guides/architecture-decision-record-template">Get the copyable ADR template</ExploreLink>
            <ExploreLink href="/blog/how-to-write-engineering-decision-log">How to write an engineering decision log</ExploreLink>
          </div>
        </section>

        <section id="meldora" className="mt-14 rounded-xl border border-border bg-card p-6 sm:p-8">
          <h2 className="text-2xl font-semibold tracking-tight">Run your decision log alongside tasks and pull requests</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
            Track draft, decided and superseded records and see who updated them. Open linked tasks and documents from the decision. In the GitHub view, link a pull request to a decision and follow it back to the reasoning.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-5">
            <Button asChild>
              <TrackedCtaLink href={destination} location="decision_log_template">
                Use this template <ArrowRight className="size-4" aria-hidden="true" />
              </TrackedCtaLink>
            </Button>
            <ExploreLink href="/features/decision-log">Explore Meldora’s decision log</ExploreLink>
          </div>
        </section>
      </article>
    </PublicLayout>
  );
}
