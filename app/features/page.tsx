import { CategoryListing } from "@/components/marketing/category-listing";
import { ExploreLink } from "@/components/marketing/page-intro";
import { marketingMetadata } from "@/lib/marketing-metadata";

export const metadata = marketingMetadata(
  "Features for Software Teams",
  "Explore Meldora’s tasks, project documents, engineering decision log, and context timeline—built to solve scattered specs, lost decisions, and disconnected PRs.",
  "/features",
);

const problems = [
  {
    problem: "Teams keep re-debating settled choices",
    solution: "Structured decision records capture the question, rejected alternatives, outcome, rationale, owner, review date, and supersession chain.",
    href: "/features/decision-log",
    cta: "See the decision log",
  },
  {
    problem: "Tickets lack the spec or design behind them",
    solution: "Tasks track status, priority, due dates, and assignees right next to linked specs, decisions, and accessible GitHub pull requests.",
    href: "/features/tasks",
    cta: "See tasks",
  },
  {
    problem: "Runbooks and specs go stale in separate drives",
    solution: "Written docs and 10 MiB file uploads stay inside the project with author/admin edit rules and version conflict warnings.",
    href: "/features/documents",
    cta: "See documents",
  },
  {
    problem: "Catching up after time away takes hours",
    solution: "The context timeline groups recent task updates, doc edits, decision revisions, and accessible GitHub links—filtered by date and type.",
    href: "/features/context-timeline",
    cta: "See the timeline",
  },
];

export default function FeaturesPage() {
  return (
    <CategoryListing
      label="Features"
      title="A workspace built to connect work and reasoning"
      description="Each feature in Meldora solves one everyday engineering handover problem while staying linked inside a single role-scoped project workspace."
      sections={[
        {
          title: "Core capabilities",
          items: [
            { href: "/features/decision-log", title: "Engineering decision log", description: "Capture alternatives, rationale, owners, review reminders, and supersession links. Import up to 25 Markdown ADRs at a time." },
            { href: "/features/tasks", title: "Task management", description: "Track status, priority, due dates, and assignees in a filterable list linked straight to docs, decisions, and PRs." },
            { href: "/features/documents", title: "Project documents", description: "Write living specs and runbooks or upload files up to 10 MiB, protected by edit permissions and conflict warnings." },
            { href: "/features/context-timeline", title: "Project context timeline", description: "Trace selected recent task, document, decision, and accessible GitHub link activity across a project." },
          ],
        },
      ]}
      after={
        <section className="mt-16 border-t border-border pt-12">
          <h2 className="text-2xl font-semibold tracking-tight">Problems Meldora is built to solve</h2>
          <p className="mt-3 max-w-2xl leading-7 text-muted-foreground">
            Most software teams already have a code host and a chat tool. The gap appears between them—when reasoning drifts away from tasks and shipped pull requests.
          </p>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {problems.map((item) => (
              <div key={item.problem} className="rounded-xl border border-border bg-card p-6">
                <h3 className="font-semibold text-foreground">{item.problem}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.solution}</p>
                <div className="mt-4">
                  <ExploreLink href={item.href}>{item.cta}</ExploreLink>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-8 max-w-3xl text-sm leading-7 text-muted-foreground">
            <strong className="text-foreground">Where Meldora stays intentionally lightweight:</strong> tasks use a filtered list rather than a board or roadmap, documents avoid live co-editing in favor of conflict warnings, GitHub stays optional and read-only, and the timeline omits deleted records and chat messages.
          </p>
        </section>
      }
    />
  );
}
