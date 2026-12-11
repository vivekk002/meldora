import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { authorizedWorkspaceWhere, hasWorkspaceCapability } from "@/lib/workspace-authorization";
import { prisma } from "@/lib/prisma";
import NoWorkspace from "@/components/dashboard/no-workspace";
import DecisionsClient from "@/components/decisions/decisions-client";

export default async function DecisionsPage({ searchParams }: { searchParams: Promise<{ decision?: string | string[] }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return <NoWorkspace />;
  const workspaceId = membership.workspaceId;
  const members = await prisma.workspaceMember.findMany({ where: { workspaceId, workspace: authorizedWorkspaceWhere(session.user.id, "read") }, select: { user: { select: { id: true, name: true, email: true } } }, orderBy: { joinedAt: "asc" } });
  const { decision } = await searchParams;
  return <DecisionsClient initialDecisionId={typeof decision === "string" ? decision : undefined} workspaceName={membership.workspace.name} canWrite={hasWorkspaceCapability(membership.role, "write")} currentUserId={session.user.id} members={members.map(({ user }) => user)} />;
}
