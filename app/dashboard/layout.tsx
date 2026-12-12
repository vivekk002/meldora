import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { ClerkProvider } from "@clerk/nextjs";

interface DashboardLayoutProps {
  children: ReactNode;
}

export default async function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  // Check authentication
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const [active, memberships] = await Promise.all([
    getActiveWorkspace(session.user.id),
    prisma.workspaceMember.findMany({ where: { userId: session.user.id }, select: { workspace: { select: { id: true, name: true } } }, orderBy: [{ joinedAt: "asc" }, { id: "asc" }] }),
  ]);

  return (
    <ClerkProvider><div className="relative">
      <DashboardShell username={session.user.name || ""} role={active?.role} activeWorkspaceId={active?.workspaceId} workspaces={memberships.map((membership) => membership.workspace)}>
        {children}
      </DashboardShell>
    </div></ClerkProvider>
  );
}
