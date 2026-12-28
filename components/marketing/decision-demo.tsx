"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowDown, ArrowRight, BookOpenCheck, GitPullRequest, History, RotateCcw } from "lucide-react";
import { storageExample, templatePath, templateSignup } from "@/lib/decision-template";
import { trackFunnelEvent } from "@/lib/analytics";
import { TrackedCtaLink } from "./tracked-cta-link";
import styles from "./landing.module.css";

const steps = [
  { key: "pull", label: "Pull request", number: "#142", icon: GitPullRequest, state: "Merged", title: "Stream uploads to object storage", text: "The upload endpoint now writes files to a bucket. File references and permissions stay in PostgreSQL.", detail: "Question: why add a second storage system?", action: "Read Decision 001" },
  { key: "decision", label: "Decision", number: "001", icon: BookOpenCheck, state: "Replaced", title: storageExample.question, text: storageExample.rationale, detail: "Ruled out: keeping files in PostgreSQL, because large uploads slowed down backups.", action: "See Decision 009" },
  { key: "replacement", label: "Later update", number: "009", icon: History, state: "Current", title: "Upload directly from the browser", text: "Large uploads were timing out on the API server, so the team switched to short-lived upload URLs.", detail: "Files stay in object storage; the API checks permissions and issues an upload URL.", action: "Restart example" },
] as const;

export function DecisionDemo({ signedIn }: { signedIn: boolean }) {
  const demo = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const step = steps[index];

  function choose(next: number) {
    setIndex(next);
    trackFunnelEvent("demo_step", { step: steps[next].key });
  }

  return <section className={styles.hero}>
    <div className={styles.heroInner}>
      <div className={styles.heroCopy}>
        <div className={styles.heroKicker}><span aria-hidden="true" /> Engineering workspace</div>
        <h1>Connect engineering decisions <span>to the work.</span></h1>
        <p>Keep structured decision records, tasks, specs, and optional GitHub pull requests linked in one workspace—so teammates can see what shipped and what was ruled out.</p>
        <div className={styles.heroActions}>
          {signedIn ? <Link href="/dashboard" className={styles.primaryAction}>Open your workspace <ArrowRight aria-hidden="true" size={17} /></Link> : <TrackedCtaLink href="/signup" location="home_hero" className={styles.primaryAction}>Create a workspace <ArrowRight aria-hidden="true" size={17} /></TrackedCtaLink>}
          <a href="#demo" className={styles.secondaryAction} onClick={() => { demo.current?.focus({ preventScroll: true }); }}>Try the example <ArrowDown aria-hidden="true" size={16} /></a>
        </div>
        <p className={styles.heroNote}><strong>GitHub is optional.</strong> Sign up with email, Google, or GitHub to create a workspace—no payment step at signup.</p>
      </div>

      <section ref={demo} tabIndex={-1} id="demo" aria-label="Interactive example: follow a pull request to its decision" className={styles.demo}>
        <div className={styles.demoTop}><span><span className={styles.demoDot} /> example / uploads</span><span>Illustrative example</span></div>
        <div className={styles.demoBody}>
          <div className={styles.demoHeading}><div><span className={styles.demoOverline}>Linked record walkthrough</span><h2>From PR #142 to Decision 009</h2></div><span className={styles.demoCount}>0{index + 1} <span>/ 03</span></span></div>
          <div className={styles.demoSteps} role="group" aria-label="Choose a step in the example">
            {steps.map(({ key, label, icon: Icon }, i) => <button key={key} type="button" aria-pressed={index === i} onClick={() => choose(i)} className={styles.demoStep}>
              <span className={styles.stepIcon}><Icon aria-hidden="true" size={16} /></span><span>{label}</span>
            </button>)}
          </div>
          <div className={styles.demoCard} aria-live="polite" aria-atomic="true">
            <div key={step.key} className={styles.demoCardContent}>
              <div className={styles.demoMeta}><span>{step.label} {step.number}</span><span className={styles.demoStatus}>{step.state}</span></div>
              <h3>{step.title}</h3><p>{step.text}</p>
              <div className={styles.demoDetail}>{step.detail}</div>
            </div>
          </div>
          <div className={styles.demoBottom}>
            <button type="button" onClick={() => choose((index + 1) % steps.length)} className={styles.demoNext}>{step.action} {index === 2 ? <RotateCcw aria-hidden="true" size={15} /> : <ArrowRight aria-hidden="true" size={15} />}</button>
            <TrackedCtaLink location="demo_template" href={signedIn ? templatePath : templateSignup} className={styles.demoTemplate}>Use the template</TrackedCtaLink>
          </div>
        </div>
      </section>
    </div>
    <div className={styles.heroFoot}><span>Decisions, tasks, docs, and chat in one workspace</span><span>Optional read-only GitHub <i /> Per-viewer access checks</span></div>
  </section>;
}
