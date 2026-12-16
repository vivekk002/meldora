import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { channelScope } from "@/lib/channel-authorization";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { NextResponse } from "next/server";

type Context = { params: Promise<{ id: string }> };

async function authorized(id: string, userId: string, write = false) {
  const active = await getActiveWorkspace(userId);
  if (!active) return null;
  return prisma.channel.findFirst({
    where: { id, workspaceId: active.workspaceId, ...channelScope(userId, write ? "send_messages" : "view_chat") },
    select: { id: true },
  });
}

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!await authorized(id, session.user.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const users = await prisma.$queryRaw<{ name: string | null }[]>`
    SELECT u."name" FROM "ChatTyping" t
    JOIN "User" u ON u."id" = t."userId"
    JOIN "Channel" c ON c."id" = t."channelId"
    JOIN "WorkspaceMember" m ON m."workspaceId" = c."workspaceId" AND m."userId" = t."userId"
    WHERE t."channelId" = ${id} AND t."userId" <> ${session.user.id}
      AND t."updatedAt" > NOW() - INTERVAL '6 seconds'
    ORDER BY t."updatedAt" DESC LIMIT 5`;
  return NextResponse.json(users.map((user) => user.name || "A teammate"), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!await authorized(id, session.user.id, true)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.$executeRaw`DELETE FROM "ChatTyping" WHERE "channelId" = ${id} AND "updatedAt" < NOW() - INTERVAL '1 minute'`;
  await prisma.$executeRaw`
    INSERT INTO "ChatTyping" ("channelId", "userId", "updatedAt") VALUES (${id}, ${session.user.id}, NOW())
    ON CONFLICT ("channelId", "userId") DO UPDATE SET "updatedAt" = NOW()
    WHERE "ChatTyping"."updatedAt" < NOW() - INTERVAL '2 seconds'`;
  return new NextResponse(null, { status: 204 });
}

export async function DELETE(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  await prisma.$executeRaw`DELETE FROM "ChatTyping" WHERE "channelId" = ${id} AND "userId" = ${session.user.id}`;
  return new NextResponse(null, { status: 204 });
}
