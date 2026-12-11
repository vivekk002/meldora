import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import GitHubClient from "@/components/github/github-client";

export default async function RepositoryPage({ params }: { params: Promise<{ repositoryId: string }> }) {
  const session = await auth();
  if (!session?.user.id) redirect("/login");
  const { repositoryId } = await params;
  return <GitHubClient appSlug={process.env.GITHUB_APP_SLUG || ""} view="detail" repositoryId={repositoryId} />;
}
