import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { safeSharedWorkPath } from "@/lib/safe-work-return";
import { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { ClerkProvider } from "@clerk/nextjs";
import { getActiveProject, projectPermissionScope } from "@/lib/active-project";

interface DashboardLayoutProps {
  children: ReactNode;
}

export default async function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  // Check authentication
  const session = await auth();

  if (!session?.user) {
    const destination = safeSharedWorkPath((await headers()).get("x-meldora-work-return"));
    redirect(destination ? `/login?return_to=${encodeURIComponent(destination)}` : "/login");
  }

  const [active, memberships] = await Promise.all([
    getActiveWorkspace(session.user.id),
    prisma.workspaceMember.findMany({ where: { userId: session.user.id }, select: { workspace: { select: { id: true, name: true } } }, orderBy: [{ joinedAt: "asc" }, { id: "asc" }] }),
  ]);
  const [project, projects, chatProject, chatProjects] = active ? await Promise.all([
    getActiveProject(session.user.id, active.workspaceId),
    prisma.project.findMany({ where: { workspaceId: active.workspaceId, ...projectPermissionScope(session.user.id, "view_work") }, select: { id: true, name: true }, orderBy: [{ isDefault: "desc" }, { name: "asc" }] }),
    getActiveProject(session.user.id, active.workspaceId, "view_chat"),
    prisma.project.findMany({ where: { workspaceId: active.workspaceId, ...projectPermissionScope(session.user.id, "view_chat") }, select: { id: true, name: true } }),
  ]) : [null, [], null, []];

  return (
    <ClerkProvider><div className="relative">
      <DashboardShell username={session.user.name || ""} role={active?.role} activeWorkspaceId={active?.workspaceId} workspaces={memberships.map((membership) => membership.workspace)} activeProjectId={project?.id} projects={projects} chatProject={chatProject} chatProjects={chatProjects}>
        {children}
      </DashboardShell>
    </div></ClerkProvider>
  );
}
