import { PublicLayout } from "@/components/marketing/public-layout";
import { ExploreLink, PageIntro } from "@/components/marketing/page-intro";
import { marketingMetadata } from "@/lib/marketing-metadata";

export const metadata = marketingMetadata(
  "Collaboration Workspace for Startup Teams",
  "Solve startup handovers and lost MVP trade-offs by connecting tasks, specs, engineering decisions, public chat, and optional GitHub repositories in Meldora.",
  "/solutions/startup-teams",
);

const painPoints = [
  {
    problem: "“Why did we ship this shortcut?”",
    fix: "Early MVP trade-offs feel obvious at the time, then look like bugs six months later. Record a brief decision noting the deadline constraint, rejected alternative, and a review date so the team knows when to revisit it.",
  },
  {
    problem: "Onboarding hire #5 interrupts engineers #1–#4",
    fix: "Instead of walking every new teammate through old chat history, maintain one living handover document linked straight to active tasks, current specs, and Decided records (with Superseded choices clearly marked).",
  },
  {
    problem: "Contractors or advisors share the workspace",
    fix: "Use Viewer and Member project roles to scope workspace access—and let optional GitHub OAuth enforce repository visibility separately so private code stays locked down.",
  },
];

export default function StartupTeamsPage() {
  return (
    <PublicLayout>
      <PageIntro
        label="For startup teams"
        title="Keep fast MVP decisions from becoming mystery code"
        description="Small software teams move quickly by making pragmatic trade-offs. Meldora connects those choices to tasks, specs, and optional pull request links so the reasoning survives your next sprint."
      />
      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight">Three startup problems Meldora solves directly</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {painPoints.map((item) => (
              <article key={item.problem} className="rounded-xl border border-border bg-background p-6">
                <h3 className="font-semibold text-foreground">{item.problem}</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">{item.fix}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-6 md:grid-cols-2 md:gap-20">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight">Example: shipping an MVP billing export</h2>
          <p className="mt-5 leading-8 text-muted-foreground">
            Suppose a three-person team needs a quick CSV billing export before a pilot launch. Instead of building a background job pipeline immediately, they record a Draft decision documenting the synchronous export approach, accept the 5,000-row cap as a trade-off, and set a 90-day review date.
          </p>
          <p className="mt-4 leading-8 text-muted-foreground">
            They link the spec document and implementation task to the decision, discuss edge cases in the project’s public chat channel, and optionally attach the GitHub pull request. Ninety days later, the owner gets a review reminder to check whether usage justifies upgrading to queued exports.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
            <ExploreLink href="/features/decision-log">Explore the decision log</ExploreLink>
            <ExploreLink href="/features/context-timeline">Explore the context timeline</ExploreLink>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-6">
          <h3 className="font-semibold">A 10-minute starting workflow</h3>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-7 text-muted-foreground">
            <li>Create a workspace (starts with a General project, default #general channels, and Admin/Member/Viewer roles).</li>
            <li>Invite teammates with the right project role—no payment step at signup.</li>
            <li>Record one consequential decision and link the task and spec behind it.</li>
            <li>Optionally connect a GitHub repository later when your team wants PR references linked inside Meldora.</li>
          </ol>
          <p className="mt-5 border-t border-border pt-4 text-xs leading-6 text-muted-foreground">
            Current scope: filtered task list (no boards or roadmaps), conflict-warned doc editing (no live co-editing), and read-only GitHub links with no automatic issue sync.
          </p>
        </div>
      </section>
      <section className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-8 gap-y-4 px-5 py-10 sm:px-6">
          <ExploreLink href="/blog/project-context-for-new-teammates">Read the onboarding handover guide</ExploreLink>
          <ExploreLink href="/compare/github-projects">Compare Meldora and GitHub Projects</ExploreLink>
          <ExploreLink href="/guides/how-meldora-works">How Meldora works</ExploreLink>
        </div>
      </section>
    </PublicLayout>
  );
}
