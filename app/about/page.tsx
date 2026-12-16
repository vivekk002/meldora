import { PublicLayout } from "@/components/marketing/public-layout";
import { ExploreLink } from "@/components/marketing/page-intro";
import { marketingMetadata } from "@/lib/marketing-metadata";

export const metadata = marketingMetadata(
  "About: Connected Team Workspace",
  "Learn why Meldora exists: connecting software tasks, documents, engineering decision records, team conversations, and accessible GitHub pull requests.",
  "/about",
);

export default function AboutPage() {
  return <PublicLayout><article className="mx-auto max-w-4xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
    <p className="text-sm font-medium text-primary">About Meldora</p>
    <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl">Keep the reasoning behind the work within reach.</h1>
    <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">Meldora is a workspace for software teams to connect tasks, documents, decisions, conversations and accessible GitHub work.</p>
    <section className="mt-14 border-t border-border pt-10"><h2 className="text-3xl font-semibold tracking-tight">Why Meldora?</h2><p className="mt-5 leading-8 text-muted-foreground">A task can explain what needs to happen, while a decision record captures the alternatives and reasoning behind a choice. Meldora gives teams a place to connect those records with supporting documents and accessible pull requests, so a teammate has a clearer path back to the context.</p><p className="mt-4 leading-8 text-muted-foreground">The workspace also includes public-channel chat, notifications and a timeline of selected recent activity. The timeline is not a complete audit history, and the GitHub integration does not synchronize GitHub Projects or automatically turn issues into tasks.</p></section>
    <section className="mt-14 border-t border-border pt-10"><h2 className="text-3xl font-semibold tracking-tight">Explore the workspace</h2><p className="mt-5 leading-8 text-muted-foreground">Read the guides for step-by-step help, or explore the features to see how the pieces fit together.</p><div className="mt-6 flex flex-wrap gap-x-8 gap-y-4"><ExploreLink href="/features">Explore features</ExploreLink><ExploreLink href="/solutions/startup-teams">Meldora for startup teams</ExploreLink><ExploreLink href="/guides/how-meldora-works">Learn how Meldora works</ExploreLink><ExploreLink href="/blog">Read the blog</ExploreLink></div></section>
    <section id="contact" className="mt-14 scroll-mt-6 border-t border-border pt-10"><h2 className="text-3xl font-semibold tracking-tight">Contact Meldora</h2><p className="mt-5 leading-8 text-muted-foreground">For questions or help with Meldora, email <a href="mailto:support@meldora.site" className="rounded-sm text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">support@meldora.site</a>.</p></section>
  </article></PublicLayout>;
}
