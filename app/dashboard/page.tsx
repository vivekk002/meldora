import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { WorkspaceDirectory } from "@/components/dashboard/workspace-directory";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const [active, memberships] = await Promise.all([
    getActiveWorkspace(session.user.id),
    prisma.workspaceMember.findMany({
      where: { userId: session.user.id },
      select: {
        role: true,
        workspace: {
          select: {
            id: true,
            name: true,
            description: true,
            _count: { select: { projects: true, members: true } },
          },
        },
      },
      orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
    }),
  ]);
  return (
    <WorkspaceDirectory
      activeWorkspaceId={active?.workspaceId}
      workspaces={memberships.map(({ workspace, role }) => ({
        id: workspace.id,
        name: workspace.name,
        description: workspace.description,
        role,
        projectsCount: workspace._count.projects,
        membersCount: workspace._count.members,
      }))}
    />
  );
}
