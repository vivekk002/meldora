import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import GitHubClient from "@/components/github/github-client";

export default async function GitHubPage() {
  const session = await auth();
  if (!session?.user.id) redirect("/login");
  return <GitHubClient appSlug={process.env.GITHUB_APP_SLUG || ""} />;
}
