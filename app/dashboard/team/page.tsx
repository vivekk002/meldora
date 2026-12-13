import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import TeamClient from "@/components/team/team-client";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { authorizedWorkspaceWhere } from "@/lib/workspace-authorization";

export default async function TeamPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const membership = await getActiveWorkspace(session.user.id);

  if (!membership) {
    return <NoWorkspace />;
  }

  const isAdmin = membership.role === "ADMIN";

  const [members, invitations] = await Promise.all([
    prisma.workspaceMember.findMany({
      where: { workspaceId: membership.workspaceId, workspace: authorizedWorkspaceWhere(session.user.id, "read") },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { joinedAt: "asc" },
    }),
    isAdmin
      ? prisma.invitation.findMany({
          where: {
            workspaceId: membership.workspaceId,
            workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        })
      : Promise.resolve([]),
  ]);

  const serializedMembers = members.map((m) => ({
    id: m.id,
    role: m.role,
    joinedAt: m.joinedAt.toISOString(),
    user: {
      id: m.user.id,
      name: m.user.name,
      email: m.user.email,
      image: m.user.image,
    },
  }));

  const now = new Date().getTime();
  const serializedInvitations = invitations.map((inv) => ({
    id: inv.id,
    email: inv.email,
    role: inv.role,
    token: inv.expiresAt.getTime() > now ? inv.token : null,
    expiresAt: inv.expiresAt.toISOString(),
    isExpired: inv.expiresAt.getTime() <= now,
  }));

  return (
    <TeamClient
      workspaceName={membership.workspace.name}
      isAdmin={isAdmin}
      currentUserId={session.user.id}
      initialMembers={serializedMembers}
      initialInvitations={serializedInvitations}
    />
  );
}
