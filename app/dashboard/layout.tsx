import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { safeSharedWorkPath } from "@/lib/safe-work-return";
import { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { ClerkProvider } from "@clerk/nextjs";
import { ACTIVE_PROJECT_COOKIE } from "@/lib/active-project";
import { hasProjectPermission } from "@/lib/project-permissions";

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

  const [active, memberships, cookieStore] = await Promise.all([
    getActiveWorkspace(session.user.id),
    prisma.workspaceMember.findMany({ where: { userId: session.user.id }, select: { workspace: { select: { id: true, name: true } } }, orderBy: [{ joinedAt: "asc" }, { id: "asc" }] }),
    cookies(),
  ]);

  const rawProjects = active ? await prisma.project.findMany({
    where: { workspaceId: active.workspaceId },
    select: {
      id: true,
      name: true,
      isDefault: true,
      members: { where: { userId: session.user.id }, select: { role: { select: { permissions: true } } }, take: 1 },
    },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }, { id: "asc" }],
  }) : [];

  const selectedProjectCookie = cookieStore.get(ACTIVE_PROJECT_COOKIE)?.value;
  const selectedId = selectedProjectCookie && selectedProjectCookie.length <= 128 ? selectedProjectCookie : undefined;

  const viewWorkRows = active
    ? rawProjects.filter((item) => hasProjectPermission(active.role, item.members[0]?.role.permissions, "view_work"))
    : [];
  const project = (selectedId ? viewWorkRows.find((item) => item.id === selectedId) : undefined) ?? viewWorkRows[0] ?? null;
  const projects = [...viewWorkRows]
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name))
    .map(({ id, name }) => ({ id, name }));

  const viewChatRows = active
    ? rawProjects.filter((item) => hasProjectPermission(active.role, item.members[0]?.role.permissions, "view_chat"))
    : [];
  const chatProjectRow = (selectedId ? viewChatRows.find((item) => item.id === selectedId) : undefined) ?? viewChatRows[0] ?? null;
  const chatProject = chatProjectRow ? { id: chatProjectRow.id, name: chatProjectRow.name } : null;
  const chatProjects = viewChatRows.map(({ id, name }) => ({ id, name }));

  return (
    <ClerkProvider><div className="relative">
      <DashboardShell userId={session.user.id} username={session.user.name || ""} role={active?.role} activeWorkspaceId={active?.workspaceId} workspaces={memberships.map((membership) => membership.workspace)} activeProjectId={project?.id} projects={projects} chatProject={chatProject} chatProjects={chatProjects}>
        {children}
      </DashboardShell>
    </div></ClerkProvider>
  );
}
