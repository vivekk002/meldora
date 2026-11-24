import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import TeamClient from "@/components/team/team-client";
import NoWorkspace from "@/components/dashboard/no-workspace";

export default async function TeamPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: session.user.id },
    include: { workspace: true },
    orderBy: { joinedAt: "asc" },
  });

  if (!membership) {
    return <NoWorkspace />;
  }

  const isAdmin = membership.role === "ADMIN";

  const [members, invitations] = await Promise.all([
    prisma.workspaceMember.findMany({
      where: { workspaceId: membership.workspaceId },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { joinedAt: "asc" },
    }),
    isAdmin
      ? prisma.invitation.findMany({
          where: {
            workspaceId: membership.workspaceId,
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: "desc" },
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

  const serializedInvitations = invitations.map((inv) => ({
    id: inv.id,
    email: inv.email,
    role: inv.role,
    token: inv.token,
    expiresAt: inv.expiresAt.toISOString(),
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
