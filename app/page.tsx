import Link from "next/link";
import { ArrowRight, BookOpenText, GitPullRequest, MessageSquareText } from "lucide-react";
import { auth } from "@/lib/auth";
import { marketingMetadata } from "@/lib/marketing-metadata";
import { PublicLayout } from "@/components/marketing/public-layout";
import { FaqSection } from "@/components/marketing/faq-section";
import { faqItems } from "@/lib/marketing-faq";
import { ExploreLink } from "@/components/marketing/page-intro";
import { TrackedCtaLink } from "@/components/marketing/tracked-cta-link";
import { Button } from "@/components/ui/button";
import { DecisionDemo } from "@/components/marketing/decision-demo";
import { getSiteUrl } from "@/lib/seo";

export const metadata = {
  ...marketingMetadata(
    "Engineering Decisions Linked to GitHub Pull Requests",
    "Find out why a pull request was merged. Follow GitHub changes to the decisions, rejected alternatives, tasks and documents behind them.",
    "/",
  ),
  title: { absolute: "Engineering Decisions Linked to GitHub Pull Requests | Meldora" },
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
    <DecisionDemo signedIn={signedIn} />
    <section className="border-y border-border bg-card"><div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:px-6 md:grid-cols-3 md:gap-12 md:py-18">
      <div><BookOpenText className="size-5 text-primary" aria-hidden="true" /><h2 className="mt-4 text-lg font-semibold">Remember the reasoning</h2><p className="mt-2 text-sm leading-7 text-muted-foreground">Record the question, options and outcome, then link the decision to the work it explains.</p></div>
      <div><GitPullRequest className="size-5 text-primary" aria-hidden="true" /><h2 className="mt-4 text-lg font-semibold">Connect GitHub work</h2><p className="mt-2 text-sm leading-7 text-muted-foreground">Connect accessible repositories and link pull requests to workspace tasks or decisions.</p></div>
      <div><MessageSquareText className="size-5 text-primary" aria-hidden="true" /><h2 className="mt-4 text-lg font-semibold">Give the team context</h2><p className="mt-2 text-sm leading-7 text-muted-foreground">Keep documents and conversations close to the tasks your team is working on.</p></div>
    </div></section>
    <section className="border-t border-border"><div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-6 md:grid-cols-2 md:gap-16"><div><h2 className="text-3xl font-semibold tracking-tight">How a team can use Meldora</h2><p className="mt-5 leading-8 text-muted-foreground">Create a workspace, invite teammates and write down the requirements for a piece of work. Add tasks for the outcomes to deliver and a decision record when the team needs to explain a consequential choice. Link the related records so the next person can follow the reasoning.</p><p className="mt-4 leading-8 text-muted-foreground">A workspace admin can connect an accessible GitHub repository. Team members with the necessary access can view repository details and link pull requests to tasks or decisions. The timeline provides a starting point for selected recent activity; it is not a complete audit history.</p></div><div className="space-y-5 md:pt-1"><h2 className="text-2xl font-semibold">Explore the workspace</h2><p><ExploreLink href="/features/tasks">Plan and track tasks</ExploreLink></p><p><ExploreLink href="/features/documents">Write and share project documents</ExploreLink></p><p><ExploreLink href="/guides/how-meldora-works">Read how Meldora works</ExploreLink></p><p><ExploreLink href="/compare/github-projects">Compare Meldora with GitHub Projects</ExploreLink></p></div></div></section>
    <section className="border-t border-border"><div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-14 sm:px-6 md:flex-row md:items-center"><div><h2 className="text-2xl font-semibold tracking-tight">Record the reason behind your next change.</h2><p className="mt-2 text-sm text-muted-foreground">Start with a workspace, a task or a decision.</p></div><Button asChild size="lg">{signedIn ? <Link href="/dashboard">Open dashboard <ArrowRight aria-hidden="true" className="size-4" /></Link> : <TrackedCtaLink href="/signup" location="home_footer_cta">Get started <ArrowRight aria-hidden="true" className="size-4" /></TrackedCtaLink>}</Button></div></section>
    <FaqSection items={faqItems("getting-started")} />
  </PublicLayout>;
}
