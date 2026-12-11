import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { lockWorkspaceWrite, WorkspaceWriteDenied, workspaceResourceScope } from "@/lib/workspace-authorization";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { notifyWorkspace } from "@/lib/app-notifications";
import { Prisma } from "@prisma/client";
import { publishChatChange } from "@/lib/realtime-events";

type Params = { params: Promise<{ id: string }> };
const MESSAGE_PAGE_SIZE = 50;

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const active = await getActiveWorkspace(session.user.id);
    if (!active) return NextResponse.json({ error: "Channel not found" }, { status: 404 });

    const channel = await prisma.channel.findFirst({
      where: { id, workspaceId: active.workspaceId, isPrivate: false, ...workspaceResourceScope(session.user.id, "read") },
      select: { id: true },
    });
    if (!channel) return NextResponse.json({ error: "Channel not found" }, { status: 404 });

    const before = req.nextUrl.searchParams.get("before");
    if (before) {
      const cursor = await prisma.message.findFirst({ where: { id: before, channelId: id, channel: { workspaceId: active.workspaceId, isPrivate: false, ...workspaceResourceScope(session.user.id, "read") } }, select: { id: true } });
      if (!cursor) return NextResponse.json({ error: "Message cursor not found" }, { status: 400 });
    }
    const [{ readThrough }] = await prisma.$queryRaw<{ readThrough: Date }[]>`SELECT clock_timestamp() AS "readThrough"`;
    const unread = await prisma.$queryRaw<{ createdAt: Date }[]>`SELECT "createdAt" FROM "AppNotification" WHERE "recipientId" = ${session.user.id} AND "workspaceId" = ${active.workspaceId} AND "channelId" = ${id} AND "type" = 'CHAT_MESSAGE' AND "readAt" IS NULL LIMIT 1`;
    const page = await prisma.message.findMany({
      where: { channelId: id, channel: { workspaceId: active.workspaceId, isPrivate: false, ...workspaceResourceScope(session.user.id, "read") } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: MESSAGE_PAGE_SIZE + 1,
      ...(before ? { cursor: { id: before }, skip: 1 } : {}),
      include: {
        author: { select: { id: true, name: true, image: true } },
      },
    });

    const hasMore = page.length > MESSAGE_PAGE_SIZE;
    const messages = page.slice(0, MESSAGE_PAGE_SIZE).reverse();
    const documents = messages.length ? await prisma.$queryRaw<{ messageId: string; id: string; title: string }[]>`SELECT md."messageId", d."id", d."title" FROM "MessageDocument" md JOIN "Message" msg ON msg."id" = md."messageId" JOIN "Channel" c ON c."id" = msg."channelId" AND c."workspaceId" = md."workspaceId" JOIN "Document" d ON d."id" = md."documentId" AND d."workspaceId" = md."workspaceId" JOIN "WorkspaceMember" m ON m."workspaceId" = c."workspaceId" WHERE c."id" = ${id} AND c."workspaceId" = ${active.workspaceId} AND c."isPrivate" = false AND m."userId" = ${session.user.id} AND md."messageId" IN (${Prisma.join(messages.map((message) => message.id))})` : [];
    const byMessage = new Map(documents.map((item) => [item.messageId, { id: item.id, title: item.title }]));
    return NextResponse.json(messages.map((message) => ({ ...message, document: byMessage.get(message.id) ?? null })), { status: 200, headers: { "X-Messages-Read-Through": readThrough.toISOString(), "X-Messages-Has-More": String(hasMore), ...(unread[0] ? { "X-Messages-Unread-Since": unread[0].createdAt.toISOString() } : {}), "Cache-Control": "no-store" } });
  } catch (error) {
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const active = await getActiveWorkspace(session.user.id);
    if (!active) return NextResponse.json({ error: "Channel not found" }, { status: 404 });
    const { content, documentId } = await req.json();

    if (typeof content !== "string" || (!content.trim() && !documentId) || content.length > 4000 || (documentId !== undefined && (typeof documentId !== "string" || !documentId || documentId.length > 128))) {
      return NextResponse.json(
        { error: "Add a message or a document; messages can have at most 4000 characters" },
        { status: 400 },
      );
    }

    const channel = await prisma.channel.findFirst({
      where: { id, workspaceId: active.workspaceId, isPrivate: false, workspace: { members: { some: { userId: session.user.id } } } },
      select: { id: true, workspaceId: true },
    });

    if (!channel) {
      return NextResponse.json({ error: "Channel not found" }, { status: 404 });
    }

    const membership = await prisma.workspaceMember.findUnique({
      where: { userId_workspaceId: { userId: session.user.id, workspaceId: channel.workspaceId } },
      select: { role: true },
    });
    if (!membership) return NextResponse.json({ error: "Channel not found" }, { status: 404 });
    if (membership.role === "VIEWER") {
      return NextResponse.json({ error: "You have read-only access to this channel" }, { status: 403 });
    }

    const message = await prisma.$transaction(async (tx) => {
      await lockWorkspaceWrite(tx, session.user.id, channel.workspaceId);
      const stillAvailable = await tx.channel.findFirst({
        where: { id, workspaceId: channel.workspaceId, isPrivate: false },
        select: { id: true },
      });
      if (!stillAvailable) return null;
      const document = documentId ? await tx.document.findFirst({ where: { id: documentId, workspaceId: channel.workspaceId }, select: { id: true, title: true } }) : null;
      if (documentId && !document) return null;
      const created = await tx.message.create({
        data: { content: content.trim(), authorId: session.user.id, channelId: id },
        include: { author: { select: { id: true, name: true, image: true } } },
      });
      if (document) await tx.$executeRaw`INSERT INTO "MessageDocument" ("messageId", "documentId", "workspaceId") VALUES (${created.id}, ${document.id}, ${channel.workspaceId})`;
      await notifyWorkspace(tx, { workspaceId: channel.workspaceId, actorId: session.user.id, type: "CHAT_MESSAGE", channelId: id });
      return { ...created, document };
    });
    if (!message) return NextResponse.json({ error: "Channel or document not found" }, { status: 404 });

    publishChatChange(id);
    return NextResponse.json(message, { status: 201 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) {
      return NextResponse.json({ error: "Your channel write access changed. Refresh and try again" }, { status: 403 });
    }
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
