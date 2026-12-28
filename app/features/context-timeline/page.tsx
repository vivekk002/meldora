import Link from "next/link";
import { ArrowDown, ArrowRight, BookOpenCheck, CalendarDays, FileText, GitPullRequest, ListFilter, Search } from "lucide-react";
import { PublicLayout } from "@/components/marketing/public-layout";
import { FaqSection } from "@/components/marketing/faq-section";
import { TrackedCtaLink } from "@/components/marketing/tracked-cta-link";
import { faqItems } from "@/lib/marketing-faq";
import { marketingMetadata } from "@/lib/marketing-metadata";
import styles from "@/components/marketing/landing.module.css";

export const metadata = marketingMetadata("Project Context Timeline for Software Teams", "Follow recorded decisions, linked tasks, documents and accessible pull requests in Meldora’s workspace context timeline.", "/features/context-timeline");

const exampleEvents = [
  { icon: GitPullRequest, label: "Pull request linked", title: "#142 Stream uploads", detail: "Linked to the storage decision" },
  { icon: BookOpenCheck, label: "Decision recorded", title: "Choose how to store uploads", detail: "Outcome and rationale recorded" },
  { icon: FileText, label: "Document created", title: "Upload requirements", detail: "Background for the team" },
];

export default function ContextTimelinePage() {
  return <PublicLayout>
    <section className={styles.hero}>
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <div className={styles.heroKicker}><span aria-hidden="true" /> Context timeline</div>
          <h1>See how the work <span>came together.</span></h1>
          <p>Follow recorded decisions, related work and accessible pull request links in one project timeline. Find a starting point, then open the source for the details.</p>
          <div className={styles.heroActions}>
            <TrackedCtaLink href="/signup" location="timeline_hero" className={styles.primaryAction}>Create a workspace <ArrowRight aria-hidden="true" size={17} /></TrackedCtaLink>
            <a href="#timeline-example" className={styles.secondaryAction}>See the example <ArrowDown aria-hidden="true" size={16} /></a>
          </div>
          <p className={styles.heroNote}>A clearer starting point for catching up with your team.</p>
        </div>

        <div id="timeline-example" className={styles.demo} role="group" aria-label="Example project timeline">
          <div className={styles.demoTop}><span><span className={styles.demoDot} /> Project / timeline</span><span>Illustrative example</span></div>
          <div className={styles.demoBody}>
            <div className={styles.demoHeading}><div><span className={styles.demoOverline}>Recent project context</span><h2>How a change took shape</h2></div><CalendarDays aria-hidden="true" size={21} className="text-[#c5e1b6]" /></div>
            <div className={styles.demoCard}>
              <div className={styles.demoMeta}><span>Project activity</span><span className={styles.demoStatus}>Latest first</span></div>
              <ol className="mt-5 border-l border-[#a7bca8] pl-5 dark:border-[#72927b]">
                {exampleEvents.map(({ icon: Icon, label, title, detail }, index) => <li key={label} className="relative pb-5 last:pb-0"><span aria-hidden="true" className="absolute -left-[25px] top-1.5 size-2 rounded-full bg-[#568264] dark:bg-[#b0d69c]" /><div className="flex items-center gap-2 text-xs font-medium text-[#52685a] dark:text-[#c1d1c2]"><Icon aria-hidden="true" className="size-3.5" />{label}</div><p className="mt-1 font-semibold !text-[#203b2d] dark:!text-[#f1f6ed]">{title}</p><p className="mt-0.5 text-xs">{detail}</p>{index < exampleEvents.length - 1 && <span className="sr-only">Earlier activity follows.</span>}</li>)}
              </ol>
            </div>
            <p className="mt-4 text-xs leading-5 text-[#bfd1c0]">Open an event in your workspace to see the current record.</p>
          </div>
        </div>
      </div>
      <div className={styles.heroFoot}><span>Project history, with a path back to the source.</span><span>Tasks <i /> Documents <i /> Decisions <i /> GitHub links</span></div>
    </section>

    <section className={styles.introSection} aria-labelledby="follow-heading"><div className={styles.sectionInner}>
      <div className={styles.introGrid}><p className={styles.sectionLabel}>Find the context</p><div><h2 id="follow-heading">Catch up without starting from scratch.</h2><p>Whether you are joining a project or revisiting a change, the timeline helps you find recorded activity and move to the work behind it.</p></div></div>
      <div className={styles.featureRows}>
        <div className={styles.featureRow}><span className={styles.featureIcon}><ListFilter aria-hidden="true" size={20} /></span><span><strong>Focus on what matters</strong><small>Filter recorded activity by type and date, then browse older or newer results.</small></span></div>
        <div className={styles.featureRow}><span className={styles.featureIcon}><GitPullRequest aria-hidden="true" size={20} /></span><span><strong>Follow the connections</strong><small>Find decisions, related work and links to pull requests you can access.</small></span></div>
        <div className={styles.featureRow}><span className={styles.featureIcon}><Search aria-hidden="true" size={20} /></span><span><strong>Open the source</strong><small>Return to the current task, document, decision or pull request for details.</small></span></div>
      </div>
    </div></section>

    <section className={styles.workflowSection} aria-labelledby="example-heading"><div className={styles.sectionInner}>
      <div className={styles.workflowHeader}><p className={styles.sectionLabel}>From event to understanding</p><div><h2 id="example-heading">Follow a change back to its reasoning.</h2><p>Imagine joining a project after the team has chosen how to handle file uploads. The timeline gives you a place to start.</p></div></div>
      <ol className={styles.workflowList}>
        <li><span>01</span><h3>Find the decision</h3><p>Open the recorded choice to understand the question, alternatives and rationale.</p></li>
        <li><span>02</span><h3>See the related work</h3><p>Follow links to a supporting document, task or accessible pull request.</p></li>
        <li><span>03</span><h3>Check what is current</h3><p>Open the underlying records to see their latest details and whether a decision has been replaced.</p></li>
      </ol>
      <div className={styles.workflowFoot}><Link href="/features/decision-log">Explore the decision log <ArrowRight aria-hidden="true" size={16} /></Link><span>GitHub access is checked for each viewer.</span></div>
    </div></section>

    <section className="border-b border-border bg-card"><div className="mx-auto grid max-w-6xl gap-4 px-5 py-12 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-12 md:py-16"><h2 className="text-2xl font-semibold tracking-tight">A useful starting point</h2><div className="max-w-2xl space-y-4 text-sm leading-7 text-muted-foreground"><p>The timeline shows selected activity for work you can still open. It uses current source titles; deleted work and removed links are not shown.</p><p>It is not a complete audit log and does not include every chat message, deployment or GitHub event. Workspace and current GitHub repository access still apply.</p></div></div></section>
    <section className={styles.closeSection}><div className={styles.closeInner}><div><p className={styles.sectionLabel}>Keep the context close</p><h2>Make it easier to pick up where the team left off.</h2><p>Bring your team’s decisions and related work together in a shared workspace.</p></div><Link href="/blog/project-context-for-new-teammates" className={styles.closeAction}>Explore project handovers <ArrowRight aria-hidden="true" size={17} /></Link></div></section>
    <FaqSection items={faqItems("timeline")} />
  </PublicLayout>;
}
