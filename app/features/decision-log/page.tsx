import Link from "next/link";
import { ArrowRight, BookOpenCheck, CheckSquare, FileText, GitPullRequest, History, Users } from "lucide-react";
import { PublicLayout } from "@/components/marketing/public-layout";
import { FaqSection } from "@/components/marketing/faq-section";
import { TrackedCtaLink } from "@/components/marketing/tracked-cta-link";
import { faqItems } from "@/lib/marketing-faq";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { storageExample } from "@/lib/decision-template";
import styles from "@/components/marketing/landing.module.css";

export const metadata = marketingMetadata("Engineering Decision Log for Software Teams", "Capture engineering decisions, alternatives and rationale, then link the tasks, documents and GitHub pull requests behind the work.", "/features/decision-log");

export default function DecisionLogPage() {
  return <PublicLayout>
    <section className={styles.hero}>
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <div className={styles.heroKicker}><span aria-hidden="true" /> Decision log</div>
          <h1>Make the thinking <span>part of the work.</span></h1>
          <p>Record the question, alternatives and reasoning behind a decision. Connect it to the tasks, documents and pull requests that put it into practice.</p>
          <div className={styles.heroActions}>
            <TrackedCtaLink href="/signup" location="decision_log_hero" className={styles.primaryAction}>Create a workspace <ArrowRight aria-hidden="true" size={17} /></TrackedCtaLink>
            <Link href="/templates/decision-log" className={styles.secondaryAction}>View the decision template <ArrowRight aria-hidden="true" size={16} /></Link>
          </div>
          <p className={styles.heroNote}>A clear record for the people making the decision—and the people who come after.</p>
        </div>

        <div className={styles.demo} role="group" aria-label="Example decision record">
          <div className={styles.demoTop}><span><span className={styles.demoDot} /> Project / decisions</span><span>Example record</span></div>
          <div className={styles.demoBody}>
            <div className={styles.demoHeading}><div><span className={styles.demoOverline}>Decision 001</span><h2>A choice with its context</h2></div><BookOpenCheck aria-hidden="true" size={21} className="text-[#c5e1b6]" /></div>
            <div className={styles.demoCard}>
              <div className={styles.demoMeta}><span>Storage approach</span><span className={styles.demoStatus}>Decided</span></div>
              <h3>{storageExample.question}</h3>
              <p>{storageExample.outcome}</p>
              <div className={styles.demoDetail}>{storageExample.rationale}</div>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#bfd1c0]"><span className="inline-flex items-center gap-1.5"><CheckSquare aria-hidden="true" size={14} /> Implementation task</span><span className="inline-flex items-center gap-1.5"><FileText aria-hidden="true" size={14} /> Requirements</span><span className="inline-flex items-center gap-1.5"><GitPullRequest aria-hidden="true" size={14} /> Pull request #142</span></div>
          </div>
        </div>
      </div>
      <div className={styles.heroFoot}><span>One place for the question and the answer.</span><span>Context <i /> Alternatives <i /> Outcome <i /> Rationale</span></div>
    </section>

    <section className={styles.introSection} aria-labelledby="capture-heading"><div className={styles.sectionInner}>
      <div className={styles.introGrid}><p className={styles.sectionLabel}>A record worth returning to</p><div><h2 id="capture-heading">Give the next person more than the final answer.</h2><p>A useful record shows what the team considered, who was involved and why the outcome made sense at the time. Keep that context close to the work it explains.</p></div></div>
      <div className={styles.featureRows}>
        <div className={styles.featureRow}><span className={styles.featureIcon}><BookOpenCheck aria-hidden="true" size={20} /></span><span><strong>Capture the choice</strong><small>Write down the question, constraints, alternatives, outcome and rationale.</small></span></div>
        <div className={styles.featureRow}><span className={styles.featureIcon}><Users aria-hidden="true" size={20} /></span><span><strong>Make ownership clear</strong><small>Add an owner and participants so teammates know who was involved.</small></span></div>
        <div className={styles.featureRow}><span className={styles.featureIcon}><History aria-hidden="true" size={20} /></span><span><strong>Keep the history</strong><small>Compare revisions and link a replacement when the team changes direction.</small></span></div>
      </div>
    </div></section>

    <section className={styles.workflowSection} aria-labelledby="connect-heading"><div className={styles.sectionInner}>
      <div className={styles.workflowHeader}><p className={styles.sectionLabel}>Connected context</p><div><h2 id="connect-heading">The decision is only the beginning.</h2><p>Link the supporting material and the work that follows. Teammates can move between the reasoning and its implementation when they have access to both.</p></div></div>
      <ol className={styles.workflowList}>
        <li><span>01</span><h3>Write down the question</h3><p>Start with the context and the alternatives the team is considering. Keep the record in draft while the choice is open.</p></li>
        <li><span>02</span><h3>Connect the work</h3><p>Link a supporting document and the tasks the decision explains. Add an accessible GitHub pull request when it is ready.</p></li>
        <li><span>03</span><h3>Revisit the reasoning</h3><p>Compare revisions. If the team chooses a new direction, link the earlier record to its decided replacement.</p></li>
      </ol>
      <div className={styles.workflowFoot}><Link href="/integrations/github">Explore the GitHub integration <ArrowRight aria-hidden="true" size={16} /></Link><span>GitHub access is checked for each viewer.</span></div>
    </div></section>

    <section className={styles.closeSection}><div className={styles.closeInner}><div><p className={styles.sectionLabel}>Start with a useful question</p><h2>Make the next decision easier to understand.</h2><p>Use the template as a starting point, or create a workspace for your team’s decisions and related work.</p></div><Link href="/templates/decision-log" className={styles.closeAction}>View the decision template <ArrowRight aria-hidden="true" size={17} /></Link></div></section>
    <section className="border-b border-border bg-background"><div className="mx-auto flex max-w-6xl flex-wrap gap-x-8 gap-y-4 px-5 py-8 sm:px-6"><Link href="/guides/using-the-decision-log" className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">Learn how to use the decision log</Link><Link href="/guides/architecture-decision-record-template" className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">Read the ADR template guide</Link><Link href="/compare/decision-log-tools" className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">Compare decision log software</Link><Link href="/blog/how-to-write-engineering-decision-log" className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">How to write an engineering decision log</Link></div></section>
    <FaqSection items={faqItems("decisions")} />
  </PublicLayout>;
}
