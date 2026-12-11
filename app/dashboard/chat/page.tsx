import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import ChatClient from "@/components/chat/chat-client";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { hasWorkspaceCapability, workspaceResourceScope } from "@/lib/workspace-authorization";

export default async function ChatPage({ searchParams }: { searchParams: Promise<{ channel?: string | string[] }> }) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const membership = await getActiveWorkspace(session.user.id);

  if (!membership) {
    return <NoWorkspace />;
  }

  const channels = await prisma.channel.findMany({
    where: { workspaceId: membership.workspaceId, isPrivate: false, ...workspaceResourceScope(session.user.id, "read") },
    orderBy: { createdAt: "asc" },
  });

  const serialized = channels.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
  }));
  const { channel } = await searchParams;

  return (
    <ChatClient
      currentUserId={session.user.id}
      initialChannels={serialized}
      canWrite={hasWorkspaceCapability(membership.role, "write")}
      initialChannelId={typeof channel === "string" && channels.some((item) => item.id === channel) ? channel : undefined}
    />
  );
}
