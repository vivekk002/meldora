"use client";

import { Button } from "@/components/ui/button";
import { useRef, useState } from "react";
import { ArrowRight, BookOpenCheck, GitMerge, History, RefreshCcw } from "lucide-react";
import { storageExample, templatePath, templateSignup } from "@/lib/decision-template";
import { trackFunnelEvent } from "@/lib/analytics";
import { TrackedCtaLink } from "./tracked-cta-link";

const steps = [
  { key: "pull", label: "PR #142", icon: GitMerge, state: "Merged", title: "Stream uploads to object storage",
    text: "The upload endpoint now writes files to a bucket. Only the file reference and permissions go into PostgreSQL.",
    detail: "The team already had a working database. Why add a second storage system?", action: "Read the linked decision" },
  { key: "decision", label: "Decision", icon: BookOpenCheck, state: "Replaced", title: storageExample.question,
    text: storageExample.rationale,
    detail: "We ruled out keeping files in PostgreSQL because large uploads slowed down every backup.", action: "See what changed later" },
  { key: "replacement", label: "Update", icon: History, state: "Current", title: "Upload directly from the browser",
    text: "Six months later, large uploads were timing out on the API server. The team switched to short-lived upload URLs.",
    detail: "Files still live in object storage. The API checks permissions and issues a URL instead of forwarding the file.", action: "Restart example" },
] as const;

export function DecisionDemo({ signedIn }: { signedIn: boolean }) {
  const demo = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const step = steps[index];
  function choose(next: number) {
    setIndex(next);
    trackFunnelEvent("demo_step", { step: steps[next].key });
  }
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-7 px-4 pb-10 pt-8 sm:gap-10 sm:px-6 sm:py-14 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:py-20">
      <div className="min-w-0">
        <h1 className="max-w-xl text-balance text-[clamp(2.1rem,8vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.04em] lg:text-[clamp(3.2rem,5vw,4rem)]">Why did we merge that pull request?</h1>
        <p className="mt-4 max-w-lg text-pretty text-base leading-7 text-muted-foreground sm:mt-6 sm:text-lg sm:leading-8">Meldora links GitHub pull requests to engineering decisions. See what your team ruled out, why they chose an approach and what changed later.</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 sm:mt-7">
          <Button asChild size="lg"><TrackedCtaLink href={signedIn ? templatePath : templateSignup} location="home_hero">Use the decision template</TrackedCtaLink></Button>
          <a className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline" href="#demo" onClick={() => {
            choose(index === 0 ? 1 : 0);
            demo.current?.focus({ preventScroll: true });
          }}>Try the demo</a>
        </div>
      </div>
      <section ref={demo} tabIndex={-1} id="demo" aria-label="Interactive pull request example" className="min-w-0 scroll-mt-24 focus-visible:outline-2 focus-visible:outline-ring overflow-hidden rounded-2xl border border-primary/25 bg-card shadow-[0_12px_36px_-24px_var(--primary)]">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 text-xs sm:px-6">
          <span className="font-mono text-muted-foreground">example / uploads</span>
          <span className="font-medium text-primary">Interactive demo</span>
        </div>
        <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-5">
          <div className="relative isolate grid grid-cols-3 gap-1 before:absolute before:inset-x-[16%] before:top-5 before:-z-10 before:h-px before:bg-border" role="group" aria-label="Follow the change">
            {steps.map(({ key, icon: Icon, label }, i) => <button key={key} type="button" aria-pressed={index === i} onClick={() => choose(i)}
              className="group flex min-h-16 flex-col items-center gap-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-primary aria-pressed:text-primary focus-visible:outline-2 focus-visible:outline-ring sm:text-sm">
              <span className="grid size-10 place-items-center rounded-full border border-border bg-card transition-colors group-hover:border-primary group-aria-pressed:border-primary group-aria-pressed:bg-primary group-aria-pressed:text-primary-foreground"><Icon className="size-4" aria-hidden="true" /></span>
              {label}
            </button>)}
          </div>
          <div aria-live="polite" aria-atomic="true" className="mt-5 border-t border-border pt-4 sm:min-h-60">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-muted-foreground">{["Pull request #142", "Decision 001", "Decision 009"][index]}</span>
              <span className="rounded bg-accent px-2 py-1 font-medium text-accent-foreground">{step.state}</span>
            </div>
            <h2 className="mt-2 text-balance text-xl font-semibold leading-tight tracking-tight sm:text-2xl">{step.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.text}</p>
            <p className="mt-3 border-l-2 border-copper pl-3 text-sm leading-6">{step.detail}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4">
            <button className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline" onClick={() => choose((index + 1) % steps.length)}>
              {step.action}{index === 2 ? <RefreshCcw className="size-4" /> : <ArrowRight className="size-4" />}
            </button>
            {index === 2 && <TrackedCtaLink location="demo_template" href={signedIn ? templatePath : templateSignup} className="py-3 text-sm font-medium underline underline-offset-4">Use this example</TrackedCtaLink>}
          </div>
        </div>
      </section>
    </section>
  );
}
