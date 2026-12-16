import { CategoryListing } from "@/components/marketing/category-listing";
import { marketingMetadata } from "@/lib/marketing-metadata";

export const metadata = marketingMetadata("Solutions, Integrations and Comparisons", "Explore Meldora for startup engineering teams, see how our read-only GitHub integration works, and compare Meldora alongside GitHub Projects.", "/explore");

export default function ExplorePage() {
  return <CategoryListing label="Explore" title="See how Meldora fits your team" description="Learn about connected tools, ways to use Meldora and how it compares with other approaches." sections={[
    { title: "Solutions", items: [{ href: "/solutions/startup-teams", title: "For startup teams", description: "Keep tasks, decisions and supporting context accessible as your team grows." }] },
    { title: "Integrations", items: [{ href: "/integrations/github", title: "GitHub integration", description: "Connect accessible repositories and link pull requests to tasks and decisions." }] },
    { title: "Comparisons", items: [{ href: "/compare/github-projects", title: "Meldora vs GitHub Projects", description: "Compare planning, decision records and GitHub workflows across the two tools." }] },
  ]} />;
}
