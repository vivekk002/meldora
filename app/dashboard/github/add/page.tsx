import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import GitHubClient from "@/components/github/github-client";

export default async function AddRepositoryPage() {
  const session = await auth();
  if (!session?.user.id) redirect("/login");
  return <GitHubClient appSlug={process.env.GITHUB_APP_SLUG || ""} view="add" />;
}
