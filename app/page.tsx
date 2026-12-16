import Link from "next/link";
import { ArrowRight, BookOpenText, CircleCheck, GitPullRequest, ListTodo, MessageSquareText } from "lucide-react";
import { auth } from "@/lib/auth";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { PublicLayout } from "@/components/marketing/public-layout";
import { FaqSection } from "@/components/marketing/faq-section";
import { faqItems } from "@/lib/marketing-faq";
import { ExploreLink } from "@/components/marketing/page-intro";
import { TrackedCtaLink } from "@/components/marketing/tracked-cta-link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getSiteUrl } from "@/lib/seo";

export const metadata = {
  ...marketingMetadata(
    "A Connected Workspace for Software Teams",
    "Bring tasks, documents, decisions, conversations and GitHub work together in Meldora, a collaborative workspace for software teams.",
    "/",
  ),
  title: { absolute: "A Connected Workspace for Software Teams | Meldora" },
};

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
    <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-16 sm:px-6 sm:pb-24 sm:pt-24 lg:grid-cols-[1.05fr_.95fr] lg:gap-20 lg:pb-32 lg:pt-32">
      <div>
        <p className="text-sm font-medium text-primary">A workspace for software teams</p>
        <h1 className="mt-5 max-w-2xl text-balance text-5xl font-semibold leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">A workspace that connects your team’s thinking and work.</h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">Meldora brings tasks, documents, decisions, conversations and GitHub activity together, so your team can find the context behind a change.</p>
        <div className="mt-8 flex flex-wrap items-center gap-5"><Button asChild size="lg">{signedIn ? <Link href="/dashboard">Open dashboard <ArrowRight aria-hidden="true" className="size-4" /></Link> : <TrackedCtaLink href="/signup" location="home_hero">Get started <ArrowRight aria-hidden="true" className="size-4" /></TrackedCtaLink>}</Button><ExploreLink href="/features/decision-log">Explore the decision log</ExploreLink></div>
      </div>
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-7" aria-label="Illustrative example of connected work">
        <div className="flex items-center justify-between gap-4 border-b border-border pb-4"><span className="text-sm font-medium">Connected context</span><span className="text-xs text-muted-foreground">Illustrative example</span></div>
        <div className="relative ml-2 space-y-0 border-l border-border py-2 pl-6">
          <div className="relative py-4">
            <span className="absolute -left-[29px] top-6 size-2 rounded-full bg-primary ring-4 ring-card" />
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><CircleCheck className="size-4 text-primary" /><span>Decision</span><Badge variant="success" className="px-1.5 py-0 text-[11px]">Decided</Badge></div>
            <p className="mt-2 font-medium text-foreground">Choose an upload storage approach</p>
            <div className="mt-2 rounded-md border border-primary/25 border-l-4 border-l-primary bg-accent/40 px-3 py-2 text-xs leading-5 text-foreground">Store binary files in object storage with signed metadata records in PostgreSQL.</div>
          </div>
          <div className="relative border-t border-border py-4">
            <span className="absolute -left-[29px] top-6 size-2 rounded-full bg-primary ring-4 ring-card" />
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><ListTodo className="size-4 text-primary" /><span>Related task</span><Badge variant="secondary" className="px-1.5 py-0 text-[11px]">In progress</Badge></div>
            <p className="mt-2 font-medium text-foreground">Implement document uploads</p>
          </div>
          <div className="relative border-t border-border py-4">
            <span className="absolute -left-[29px] top-6 size-2 rounded-full bg-primary ring-4 ring-card" />
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><GitPullRequest className="size-4 text-primary" /><span>Linked pull request</span><Badge variant="success" className="px-1.5 py-0 text-[11px]">Merged</Badge></div>
            <p className="mt-2 font-medium text-foreground"><span className="tabular-nums text-muted-foreground">#142</span> Stream uploads to object storage</p>
          </div>
        </div>
        <p className="border-t border-border pt-4 text-xs leading-5 text-muted-foreground">Keep the decision, task, document, and pull request linked in one timeline.</p>
      </div>
    </section>
    <section className="border-y border-border bg-card"><div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:px-6 md:grid-cols-3 md:gap-12 md:py-18">
      <div><BookOpenText className="size-5 text-primary" aria-hidden="true" /><h2 className="mt-4 text-lg font-semibold">Remember the reasoning</h2><p className="mt-2 text-sm leading-7 text-muted-foreground">Record the question, options and outcome, then link the decision to the work it explains.</p></div>
      <div><GitPullRequest className="size-5 text-primary" aria-hidden="true" /><h2 className="mt-4 text-lg font-semibold">Connect GitHub work</h2><p className="mt-2 text-sm leading-7 text-muted-foreground">Connect accessible repositories and link pull requests to workspace tasks or decisions.</p></div>
      <div><MessageSquareText className="size-5 text-primary" aria-hidden="true" /><h2 className="mt-4 text-lg font-semibold">Give the team context</h2><p className="mt-2 text-sm leading-7 text-muted-foreground">Keep documents and conversations close to the tasks your team is working on.</p></div>
    </div></section>
    <section className="mx-auto grid max-w-6xl gap-10 px-5 py-18 sm:px-6 md:grid-cols-2 md:gap-20 md:py-24"><div><h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">A useful answer when someone asks “why?”</h2><p className="mt-5 max-w-xl text-base leading-8 text-muted-foreground">A pull request shows what changed. A decision record helps explain why. Meldora gives your team a place to keep both in view alongside the work they relate to.</p></div><div className="space-y-5 border-l border-border pl-6"><div><p className="font-medium">Start with a decision</p><p className="mt-1 text-sm leading-6 text-muted-foreground">Capture a question, alternatives and the reasoning behind the outcome.</p></div><div><p className="font-medium">Connect the work</p><p className="mt-1 text-sm leading-6 text-muted-foreground">Link tasks and documents, then connect an accessible GitHub pull request.</p></div><div><p className="font-medium">Find it later</p><p className="mt-1 text-sm leading-6 text-muted-foreground">Follow recorded activity and links in the context timeline.</p></div></div></section>
    <section className="border-t border-border"><div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-6 md:grid-cols-2 md:gap-16"><div><h2 className="text-3xl font-semibold tracking-tight">How a team can use Meldora</h2><p className="mt-5 leading-8 text-muted-foreground">Create a workspace, invite teammates and write down the requirements for a piece of work. Add tasks for the outcomes to deliver and a decision record when the team needs to explain a consequential choice. Link the related records so the next person can follow the reasoning.</p><p className="mt-4 leading-8 text-muted-foreground">A workspace admin can connect an accessible GitHub repository. Team members with the necessary access can view repository details and link pull requests to tasks or decisions. The timeline provides a starting point for selected recent activity; it is not a complete audit history.</p></div><div className="space-y-5 md:pt-1"><h2 className="text-2xl font-semibold">Explore the workspace</h2><p><ExploreLink href="/features/tasks">Plan and track tasks</ExploreLink></p><p><ExploreLink href="/features/documents">Write and share project documents</ExploreLink></p><p><ExploreLink href="/guides/how-meldora-works">Read how Meldora works</ExploreLink></p><p><ExploreLink href="/compare/github-projects">Compare Meldora with GitHub Projects</ExploreLink></p></div></div></section>
    <section className="border-t border-border"><div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-14 sm:px-6 md:flex-row md:items-center"><div><h2 className="text-2xl font-semibold tracking-tight">Give your team a place for the whole story.</h2><p className="mt-2 text-sm text-muted-foreground">Start with a workspace, a task or a decision.</p></div><Button asChild size="lg">{signedIn ? <Link href="/dashboard">Open dashboard <ArrowRight aria-hidden="true" className="size-4" /></Link> : <TrackedCtaLink href="/signup" location="home_footer_cta">Get started <ArrowRight aria-hidden="true" className="size-4" /></TrackedCtaLink>}</Button></div></section>
    <FaqSection items={faqItems("getting-started")} />
  </PublicLayout>;
}
