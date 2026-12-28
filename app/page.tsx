import Link from "next/link";
import { ArrowRight, BookOpenCheck, FileText, GitPullRequest, ListChecks } from "lucide-react";
import { auth } from "@/lib/auth";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { PublicLayout } from "@/components/marketing/public-layout";
import { FaqSection } from "@/components/marketing/faq-section";
import { faqItems } from "@/lib/marketing-faq";
import { TrackedCtaLink } from "@/components/marketing/tracked-cta-link";
import { DecisionDemo } from "@/components/marketing/decision-demo";
import { getSiteUrl } from "@/lib/seo";
import styles from "@/components/marketing/landing.module.css";

export const metadata = {
  ...marketingMetadata(
    "Engineering Decisions Linked to GitHub Pull Requests",
    "Find out why a pull request was merged. Follow GitHub changes to the decisions, rejected alternatives, tasks and documents behind them.",
    "/",
  ),
  title: { absolute: "Engineering Decisions Linked to GitHub Pull Requests | Meldora" },
};

const differences = [
  {
    instead: "standalone docs or wikis",
    heading: "Structured records, not static pages",
    body: "Capture the question, alternatives, outcome, rationale, owner, participants, and review date. Compare revisions, link a superseding record when direction changes, and import or export Markdown (up to 25 records per import).",
    limit: "No live co-editing yet: authors and workspace admins edit with conflict warnings.",
  },
  {
    instead: "standalone issue trackers",
    heading: "Tasks linked to specs and decisions",
    body: "Track task status, priority, due dates, and assignees next to the written notes (or 10 MiB file uploads), decisions, and public-channel chat they depend on—so a reviewer can trace each task to its spec and decision.",
    limit: "List view with filters only: no board, roadmap, or automatic issue-to-task sync.",
  },
  {
    instead: "pasted links in chat or PR comments",
    heading: "Permission-checked links on every view",
    body: "Linked GitHub references are stored inside Meldora and checked against both workspace membership and each viewer’s current GitHub access before repository details are shown.",
    limit: "The timeline shows selected live records—not deleted items, removed links, or chat.",
  },
];

const githubFacts = [
  {
    title: "Optional from day one",
    detail: "Tasks, documents, decisions, public chat, and the timeline work without connecting GitHub.",
  },
  {
    title: "Two-step authorization",
    detail: "A workspace admin installs the GitHub App on chosen repos; each viewer connects their own account via OAuth (offline_access).",
  },
  {
    title: "Read-only repository data",
    detail: "Shows pull requests, issues, and deployments. Links stay in Meldora and never edit GitHub code or PRs.",
  },
  {
    title: "No silent task updates",
    detail: "Merged PRs and completed issues only suggest a task status change for a member to review and save.",
  },
];

export default async function Home() {
  const session = await auth();
  const signedIn = Boolean(session?.user);

  const site = getSiteUrl().toString();
  const websiteData = JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: "Meldora", url: site }).replace(/</g, "\\u003c");
  const organizationData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Meldora",
    url: site,
    logo: new URL("/meldora-mark.svg", site).toString(),
    contactPoint: {
      "@type": "ContactPoint",
      email: "support@meldora.site",
      contactType: "customer support",
    },
  }).replace(/</g, "\\u003c");

  return <PublicLayout signedIn={signedIn}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: websiteData }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: organizationData }} />
    <DecisionDemo signedIn={signedIn} />

    <section className={styles.introSection} aria-labelledby="records-heading"><div className={styles.sectionInner}>
      <div className={styles.introGrid}><p className={styles.sectionLabel}>What connects</p><div><h2 id="records-heading">One record for each part of a change.</h2><p>Stop piecing together old chat messages, separate docs, and PR descriptions. Keep each decision alongside the tasks, files, and pull request links it governs.</p></div></div>
      <div className={styles.featureRows}>
        <Link href="/features/decision-log" className={styles.featureRow}><span className={styles.featureIcon}><BookOpenCheck aria-hidden="true" size={20} /></span><span><strong>Decision log</strong><small>Question, alternatives, outcome, rationale, review reminders, and supersession links.</small></span><ArrowRight aria-hidden="true" size={19} /></Link>
        <Link href="/features/tasks" className={styles.featureRow}><span className={styles.featureIcon}><ListChecks aria-hidden="true" size={20} /></span><span><strong>Tasks</strong><small>Status, priority, due dates, assignees, and linked specs, decisions, or PRs.</small></span><ArrowRight aria-hidden="true" size={19} /></Link>
        <Link href="/features/documents" className={styles.featureRow}><span className={styles.featureIcon}><FileText aria-hidden="true" size={20} /></span><span><strong>Documents</strong><small>Written notes or file uploads (up to 10 MiB) with version conflict warnings.</small></span><ArrowRight aria-hidden="true" size={19} /></Link>
        <Link href="/integrations/github" className={styles.featureRow}><span className={styles.featureIcon}><GitPullRequest aria-hidden="true" size={20} /></span><span><strong>Optional GitHub links</strong><small>Read-only access to PRs, issues, and deployments for connected repositories.</small></span><ArrowRight aria-hidden="true" size={19} /></Link>
      </div>
    </div></section>

    <section className={styles.compareSection} aria-labelledby="difference-heading"><div className={styles.sectionInner}>
      <div className={styles.introGrid}>
        <p className={styles.sectionLabel}>Compared to standalone tools</p>
        <div>
          <h2 id="difference-heading">Built for links between records, not separate silos.</h2>
          <p>A doc app holds prose and an issue tracker holds status. Meldora links both to structured decisions—and stays upfront about what it does not replace.</p>
        </div>
      </div>
      <div className={styles.compareGrid}>
        {differences.map((item) => <article key={item.instead} className={styles.compareCard}>
          <p className={styles.compareInstead}>Instead of {item.instead}</p>
          <h3>{item.heading}</h3>
          <p>{item.body}</p>
          <p className={styles.compareLimit}><strong>Current limit:</strong> {item.limit}</p>
        </article>)}
      </div>
      <div className={styles.compareFoot}>
        <Link href="/compare/github-projects">Compare Meldora and GitHub Projects <ArrowRight aria-hidden="true" size={16} /></Link>
        <Link href="/templates/decision-log">Browse the decision log template <ArrowRight aria-hidden="true" size={16} /></Link>
      </div>
    </div></section>

    <section className={styles.workflowSection} aria-labelledby="workflow-heading"><div className={styles.sectionInner}>
      <div className={styles.workflowHeader}><p className={styles.sectionLabel}>Setup and GitHub access</p><div><h2 id="workflow-heading">Start without GitHub. Add read-only repo links when ready.</h2><p>Set up your workspace first. Connect GitHub only if your team wants to reference pull requests, issues, or deployments inside Meldora.</p></div></div>
      <ol className={styles.workflowList}>
        <li><span>01</span><h3>Create a workspace</h3><p>Sign up with email, Google, or GitHub. Choosing &ldquo;Create a new workspace&rdquo; adds a General project, default #general channels, and Admin, Member, and Viewer roles.</p></li>
        <li><span>02</span><h3>Record decisions and tasks</h3><p>Draft options, attach requirements docs, and import up to 25 Markdown decision records at a time—no GitHub connection required.</p></li>
        <li><span>03</span><h3>Optionally connect GitHub</h3><p>An admin installs the GitHub App on selected repos; each viewer authorizes their own account via OAuth so Meldora checks access before showing repo data.</p></li>
      </ol>
      <div className={styles.accessGrid} role="region" aria-label="GitHub permissions and access model">
        {githubFacts.map((fact) => <div key={fact.title} className={styles.accessItem}>
          <h3>{fact.title}</h3>
          <p>{fact.detail}</p>
        </div>)}
      </div>
      <div className={styles.workflowFoot}>
        <div className={styles.workflowLinks}>
          <Link href="/integrations/github">Read GitHub integration details <ArrowRight aria-hidden="true" size={16} /></Link>
          <Link href="/guides/how-meldora-works">How Meldora works <ArrowRight aria-hidden="true" size={16} /></Link>
        </div>
        <span>Exact repository permission scopes are configured on GitHub during app installation.</span>
      </div>
    </div></section>

    <section className={styles.closeSection}><div className={styles.closeInner}>
      <div>
        <p className={styles.sectionLabel}>Get started</p>
        <h2>Try Meldora with one active project.</h2>
        <p>Sign up with email, Google, or GitHub to create a workspace with a General project and default roles—GitHub stays optional. No payment step at signup; pricing and plan details are not yet published.</p>
      </div>
      {signedIn ? <Link href="/dashboard" className={styles.closeAction}>Open your workspace <ArrowRight aria-hidden="true" size={17} /></Link> : <TrackedCtaLink href="/signup" location="home_footer_cta" className={styles.closeAction}>Create a workspace <ArrowRight aria-hidden="true" size={17} /></TrackedCtaLink>}
    </div></section>
    <FaqSection items={faqItems("getting-started")} />
  </PublicLayout>;
}
