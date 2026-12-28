import { PublicLayout } from "@/components/marketing/public-layout";
import { ExploreLink } from "@/components/marketing/page-intro";
import { marketingMetadata } from "@/lib/marketing-metadata";

export const metadata = marketingMetadata(
  "About: Connected Team Workspace",
  "Learn what engineering collaboration problems Meldora solves by connecting software tasks, documents, decision records, public chat, and optional GitHub repositories.",
  "/about",
);

export default function AboutPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-4xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
        <p className="text-sm font-medium text-primary">About Meldora</p>
        <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
          Connect engineering decisions to the work they explain.
        </h1>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">
          Meldora is a workspace for software teams built around a simple problem: tickets describe what to build and pull requests show what changed, yet the constraints and rejected alternatives that shaped the choice vanish into old discussions.
        </p>

        <section className="mt-14 border-t border-border pt-10">
          <h2 className="text-3xl font-semibold tracking-tight">What problem Meldora solves</h2>
          <p className="mt-5 leading-8 text-muted-foreground">
            When engineering reasoning lives outside the tools where work happens, teams pay for it twice—once during code review when reviewers lack trade-off context, and again months later when someone re-opens a settled debate or misreads a pragmatic shortcut as a bug.
          </p>
          <p className="mt-4 leading-8 text-muted-foreground">
            Meldora keeps structured decision records (question, alternatives, outcome, rationale, owner, review date, revision history, and supersession links) directly alongside project tasks, written documents or 10 MiB file uploads, public-channel chat, and optional read-only links to GitHub pull requests, issues, and deployments.
          </p>
        </section>

        <section className="mt-14 border-t border-border pt-10">
          <h2 className="text-3xl font-semibold tracking-tight">Built to be honest about scope</h2>
          <ul className="mt-5 list-disc space-y-3 pl-5 leading-7 text-muted-foreground">
            <li><strong className="text-foreground">GitHub is optional and read-only:</strong> workspace features work without GitHub. When connected, every repository view checks both workspace membership and each viewer’s own GitHub access.</li>
            <li><strong className="text-foreground">No silent automation:</strong> linking a pull request does not edit GitHub, sync GitHub Projects, or automatically change task status—merged PRs only suggest a status update to review.</li>
            <li><strong className="text-foreground">Focused records over clutter:</strong> tasks use a filterable list (not boards or roadmaps), written documents use author/admin edit permissions with conflict warnings (not live co-editing), and the timeline omits deleted items, removed links, and chat messages.</li>
          </ul>
        </section>

        <section className="mt-14 border-t border-border pt-10">
          <h2 className="text-3xl font-semibold tracking-tight">Explore Meldora</h2>
          <p className="mt-5 leading-8 text-muted-foreground">
            Browse the product features, copy a free Markdown or CSV template without signing up, or read practical problem-and-solution articles for engineering teams.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
            <ExploreLink href="/features">Explore features</ExploreLink>
            <ExploreLink href="/templates/decision-log">Decision log template</ExploreLink>
            <ExploreLink href="/solutions/startup-teams">Meldora for startup teams</ExploreLink>
            <ExploreLink href="/blog">Read problem &amp; solution articles</ExploreLink>
          </div>
        </section>

        <section id="contact" className="mt-14 scroll-mt-6 border-t border-border pt-10">
          <h2 className="text-3xl font-semibold tracking-tight">Contact Meldora</h2>
          <p className="mt-5 leading-8 text-muted-foreground">
            For questions, feedback, or support, email{" "}
            <a href="mailto:support@meldora.site" className="rounded-sm text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
              support@meldora.site
            </a>
            .
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
