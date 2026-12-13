import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WorkspaceDirectory } from "@/components/dashboard/workspace-directory";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId: session.user.id },
    select: { role: true, workspace: { select: { id: true, name: true, description: true } } },
    orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
  });
  return <WorkspaceDirectory workspaces={memberships.map(({ workspace, role }) => ({ ...workspace, role }))} />;
}
