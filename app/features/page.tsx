import { CategoryListing } from "@/components/marketing/category-listing";
import { marketingMetadata } from "@/lib/marketing-metadata";

export const metadata = marketingMetadata("Features for Software Teams", "Explore Meldora’s tasks, project documents, engineering decision log, and context timeline built to connect code changes with team reasoning.", "/features");

export default function FeaturesPage() {
  return <CategoryListing label="Features" title="A workspace for the work and its context" description="Explore how Meldora helps software teams track tasks, document decisions and find the information behind a change." sections={[{ title: "Explore the features", items: [
    { href: "/features/tasks", title: "Task management", description: "Track status and priority while keeping related work within reach." },
    { href: "/features/documents", title: "Project documents", description: "Write or upload documents and connect them to tasks and decisions." },
    { href: "/features/decision-log", title: "Engineering decision log", description: "Record the alternatives and reasoning behind important choices." },
    { href: "/features/context-timeline", title: "Project context timeline", description: "Follow selected recent workspace activity and links to related work." },
  ] }]} />;
}
