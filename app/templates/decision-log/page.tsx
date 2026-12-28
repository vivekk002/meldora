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
import { formatResourceDate } from "@/lib/resources";
import { getSiteUrl } from "@/lib/seo";

const PUBLISHED_AT = "2026-12-16";
const UPDATED_AT = "2026-12-28";

export const metadata = marketingMetadata(
  "Engineering Decision Log Template (Markdown & CSV)",
  "Copy a free engineering decision log table in Markdown or download the CSV, with worked API rate-limiting and webhook retry examples.",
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
  'DEC-014,2026-10-14,"Rate-limit public API endpoints per token",Decided,"Maya Chen","How should bursts on public API endpoints be throttled?","IP-only fixed window; Per-token sliding window","Enforce per-token sliding window limits with standard 429 Retry-After headers","Avoids blocking shared office NAT IPs while smoothing burst spikes.","2027-04-14","Task: API rate limiter; PR #196",""',
  'DEC-021,2026-11-02,"Process GitHub webhooks via durable retry queue",Decided,"Daniel Brooks","How should delayed or failed webhook deliveries be handled?","Synchronous inline handlers; Durable retry queue","Verify signatures inline, store delivery ID, and queue retries with backoff","Prevents transient DB slowdowns from dropping webhook updates.","2027-02-01","Task: Webhook worker; PR #204","DEC-018"',
].join("\n");

const columns = [
  { name: "ID & Title", purpose: "Stable identifier (for cross-referencing in PRs and specs) plus a short, outcome-oriented summary." },
  { name: "Status", purpose: "Draft (still open), Decided (active team direction), or Superseded (replaced by a newer row)." },
  { name: "Owner & Review Date", purpose: "Who owns revisiting the choice and when temporary assumptions should be rechecked." },
  { name: "Question & Alternatives", purpose: "The exact question and the credible options the team evaluated and ruled out." },
  { name: "Decision & Rationale", purpose: "The winning approach, the constraint that decided it, and accepted follow-up cost." },
  { name: "Related Work & Supersedes", purpose: "Links to the implementing task, pull request, spec document, or earlier row replaced." },
];

export default async function DecisionLogTemplatePage() {
  const signedIn = Boolean((await auth())?.user);
  const destination = signedIn ? templatePath : templateSignup;
  const site = getSiteUrl();
  const pageUrl = new URL("/templates/decision-log", site).toString();
  const breadcrumbData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: new URL("/", site).toString() },
      { "@type": "ListItem", position: 2, name: "Guides and templates", item: new URL("/guides", site).toString() },
      { "@type": "ListItem", position: 3, name: "Engineering decision log template", item: pageUrl },
    ],
  }).replace(/</g, "\\u003c");
  const articleData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: "Engineering decision log template (Markdown and CSV)",
    description: "Downloadable Markdown table and CSV engineering decision log template with worked software examples.",
    author: { "@type": "Organization", name: "Meldora Team" },
    publisher: { "@type": "Organization", name: "Meldora", url: site.toString() },
    mainEntityOfPage: pageUrl,
    datePublished: PUBLISHED_AT,
    dateModified: UPDATED_AT,
  }).replace(/</g, "\\u003c");

  return (
    <PublicLayout signedIn={signedIn}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbData }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleData }} />
      <article className="mx-auto max-w-4xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
        <p className="text-sm font-medium text-primary">Template</p>
        <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
          Engineering decision log template (Markdown and CSV)
        </h1>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">
          An engineering decision log indexes every consequential product, API, and infrastructure choice in one scannable table—so anyone can check what is settled, who owns it, and which earlier rows were replaced. Copy the Markdown table or download the CSV below without signing in.
        </p>
        <p className="mt-4 flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span>By Meldora Team</span>
          <span aria-hidden="true">·</span>
          <span>Published <time dateTime={PUBLISHED_AT}>{formatResourceDate(PUBLISHED_AT)}</time></span>
          <span aria-hidden="true">·</span>
          <span>Updated <time dateTime={UPDATED_AT}>{formatResourceDate(UPDATED_AT)}</time></span>
        </p>

        <Button asChild className="mt-5"><TrackedCtaLink href={destination} location="template_intro">Open editable template</TrackedCtaLink></Button>
        <p className="mt-2 text-sm text-muted-foreground">Try it in a workspace project with no payment step at signup.</p>
        <nav aria-label="On this page" className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-y border-border py-5 text-sm">
          <a className="text-primary underline-offset-4 hover:underline" href="#columns">Required columns</a>
          <a className="text-primary underline-offset-4 hover:underline" href="#copy-template">Copy or download</a>
          <a className="text-primary underline-offset-4 hover:underline" href="#examples">Worked examples</a>
          <a className="text-primary underline-offset-4 hover:underline" href="#spreadsheet-limits">When tables break down</a>
        </nav>

        <section id="columns" className="scroll-mt-6 pt-14">
          <h2 className="text-3xl font-semibold tracking-tight">Columns that keep a decision log useful</h2>
          <p className="mt-4 leading-8 text-muted-foreground">
            Most spreadsheet logs fail because they only write down “what we decided.” Including rejected alternatives, a review date, and related work stops teammates from reopening settled debates or shipping against outdated assumptions.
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
          <h2 className="text-3xl font-semibold tracking-tight">Copyable Markdown table and CSV download</h2>
          <p className="mt-4 leading-8 text-muted-foreground">
            Paste the Markdown table into GitHub, Notion, or a project wiki, or download the CSV for Excel or Google Sheets.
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
          <h2 className="text-3xl font-semibold tracking-tight">Two worked log entries</h2>
          <p className="mt-3 text-sm text-muted-foreground">Illustrative backend examples showing settled decisions, trade-offs, and supersession.</p>

          <div className="mt-6 space-y-6">
            <div className="space-y-4 rounded-xl border border-border bg-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div>
                  <p className="text-xs tabular-nums text-muted-foreground">DEC-014 · Effective Oct 14, 2026 · Review Apr 14, 2027</p>
                  <h3 className="mt-1 text-lg font-semibold">Throttle public API bursts with per-token sliding windows</h3>
                </div>
                <Badge variant="success">Decided</Badge>
              </div>
              <dl className="space-y-3 text-sm leading-6">
                <div>
                  <dt className="font-semibold text-foreground">Question</dt>
                  <dd className="mt-1 text-muted-foreground">How should we prevent burst traffic from degrading API latency without blocking legitimate customers behind shared office IPs?</dd>
                </div>
                <div>
                  <dt className="font-semibold text-foreground">Alternatives considered</dt>
                  <dd className="mt-1 text-muted-foreground">IP-only fixed window (simplest, but blocks unrelated teams sharing NAT egress and allows double bursts across window edges) vs. per-token sliding window.</dd>
                </div>
                <div className="rounded-lg border border-primary/25 border-l-4 border-l-primary bg-accent/40 p-3.5">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-primary">Decision &amp; rationale</dt>
                  <dd className="mt-1 font-medium text-foreground">Enforce per-token sliding window limits and return standard HTTP 429 with Retry-After headers so well-behaved clients back off smoothly.</dd>
                </div>
                <div>
                  <dt className="font-semibold text-foreground">Related work</dt>
                  <dd className="mt-1 text-muted-foreground">Implementation task: API rate limiter · Pull request: #196</dd>
                </div>
              </dl>
            </div>

            <div className="space-y-4 rounded-xl border border-border bg-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div>
                  <p className="text-xs tabular-nums text-muted-foreground">DEC-018 → Replaced by DEC-021</p>
                  <h3 className="mt-1 text-lg font-semibold">Move GitHub webhook writes to a durable retry queue</h3>
                </div>
                <Badge variant="outline">Superseded</Badge>
              </div>
              <p className="text-sm leading-6 text-muted-foreground">
                <strong className="text-foreground">Why keep DEC-018?</strong> Originally, inline request writes kept infrastructure tiny while volume was low. Once cold starts and transient DB spikes caused dropped events, the team recorded <code className="rounded bg-muted px-1 py-0.5 text-xs">DEC-021</code> (signature check inline + delivery ID deduplication + queued retries) and marked <code className="rounded bg-muted px-1 py-0.5 text-xs">DEC-018</code> Superseded—so engineers know why legacy synchronous handlers are being retired.
              </p>
            </div>
          </div>
        </section>

        <section id="spreadsheet-limits" className="scroll-mt-6 pt-14">
          <h2 className="text-3xl font-semibold tracking-tight">When a static table stops working</h2>
          <p className="mt-4 leading-8 text-muted-foreground">
            For small teams making a decision or two a month, a Markdown table works well. It starts to break down when multiple engineers edit the same file, nobody remembers to check review dates, or links to tasks and pull requests go stale silently.
          </p>
          <p className="mt-4 leading-8 text-muted-foreground">
            Need a single deep architectural write-up instead of an index table? Start with our <Link href="/guides/architecture-decision-record-template" className="text-primary underline underline-offset-4">ADR template and authentication examples</Link>.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
            <ExploreLink href="/guides/architecture-decision-record-template">Get the single-decision ADR template</ExploreLink>
            <ExploreLink href="/blog/how-to-write-engineering-decision-log">Why teams re-debate settled choices</ExploreLink>
          </div>
        </section>

        <section id="meldora" className="mt-14 rounded-xl border border-border bg-card p-6 sm:p-8">
          <h2 className="text-2xl font-semibold tracking-tight">Run the log inside Meldora with review reminders and links</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
            Import up to 25 Markdown records as drafts, track revision history and supersession links, get owner reminders seven days before review dates, and link decisions directly to tasks, specs, and accessible GitHub pull requests.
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
