import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import ChatClient from "@/components/chat/chat-client";
import NoWorkspace from "@/components/dashboard/no-workspace";

export default async function ChatPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: session.user.id },
    orderBy: { joinedAt: "asc" },
  });

  if (!membership) {
    return <NoWorkspace />;
  }

  const channels = await prisma.channel.findMany({
    where: { workspaceId: membership.workspaceId },
    orderBy: { createdAt: "asc" },
  });

  const serialized = channels.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
  }));

  return (
    <ChatClient currentUserId={session.user.id} initialChannels={serialized} />
  );
}
