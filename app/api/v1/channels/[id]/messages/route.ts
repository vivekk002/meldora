import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { lockWorkspaceWrite, WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { after, NextRequest, NextResponse } from "next/server";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { notifyWorkspace } from "@/lib/app-notifications";
import { Prisma } from "@prisma/client";
import { channelScope } from "@/lib/channel-authorization";
import { lockProjectPermission } from "@/lib/project-authorization";
import { readBoundedJson } from "@/lib/bounded-json";
import { CHAT_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";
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
      where: { id, workspaceId: active.workspaceId, ...channelScope(session.user.id, "view_chat") },
      select: { id: true },
    });
    if (!channel) return NextResponse.json({ error: "Channel not found" }, { status: 404 });

    const before = req.nextUrl.searchParams.get("before");
    const afterCursor = !before ? req.nextUrl.searchParams.get("after") : null;
    if (before) {
      const cursor = await prisma.message.findFirst({ where: { id: before, channelId: id, channel: { workspaceId: active.workspaceId, ...channelScope(session.user.id, "view_chat") } }, select: { id: true } });
      if (!cursor) return NextResponse.json({ error: "Message cursor not found" }, { status: 400 });
    } else if (afterCursor) {
      const cursor = await prisma.message.findFirst({ where: { id: afterCursor, channelId: id, channel: { workspaceId: active.workspaceId, ...channelScope(session.user.id, "view_chat") } }, select: { id: true } });
      if (!cursor) return NextResponse.json({ error: "Message cursor not found" }, { status: 400 });
    }
    const [[{ readThrough }], unread, page] = await Promise.all([
      prisma.$queryRaw<{ readThrough: Date }[]>`SELECT clock_timestamp() AS "readThrough"`,
      prisma.$queryRaw<{ createdAt: Date }[]>`SELECT "createdAt" FROM "AppNotification" WHERE "recipientId" = ${session.user.id} AND "workspaceId" = ${active.workspaceId} AND "channelId" = ${id} AND "type" = 'CHAT_MESSAGE' AND "readAt" IS NULL LIMIT 1`,
      prisma.message.findMany({
        where: { channelId: id, channel: { workspaceId: active.workspaceId, ...channelScope(session.user.id, "view_chat") } },
        orderBy: afterCursor ? [{ createdAt: "asc" }, { id: "asc" }] : [{ createdAt: "desc" }, { id: "desc" }],
        take: MESSAGE_PAGE_SIZE + 1,
        ...(before ? { cursor: { id: before }, skip: 1 } : afterCursor ? { cursor: { id: afterCursor }, skip: 1 } : {}),
        include: {
          author: { select: { id: true, name: true, image: true } },
        },
      }),
    ]);

    const hasMore = page.length > MESSAGE_PAGE_SIZE;
    const messages = afterCursor ? page.slice(0, MESSAGE_PAGE_SIZE) : page.slice(0, MESSAGE_PAGE_SIZE).reverse();
    const [documents, work] = messages.length ? await Promise.all([
      prisma.$queryRaw<{ messageId: string; id: string; title: string }[]>`SELECT md."messageId", d."id", d."title" FROM "MessageDocument" md JOIN "Message" msg ON msg."id" = md."messageId" JOIN "Channel" c ON c."id" = msg."channelId" AND c."workspaceId" = md."workspaceId" JOIN "Document" d ON d."id" = md."documentId" AND d."workspaceId" = md."workspaceId" JOIN "WorkspaceMember" m ON m."workspaceId" = c."workspaceId" LEFT JOIN "ProjectMember" pm ON pm."projectId" = d."projectId" AND pm."workspaceId" = d."workspaceId" AND pm."userId" = m."userId" LEFT JOIN "ProjectRole" pr ON pr."id" = pm."roleId" AND pr."projectId" = pm."projectId" AND pr."workspaceId" = pm."workspaceId" WHERE c."id" = ${id} AND c."workspaceId" = ${active.workspaceId} AND c."isPrivate" = false AND m."userId" = ${session.user.id} AND (m."role" = 'ADMIN' OR 'view_work' = ANY(pr."permissions")) AND md."messageId" IN (${Prisma.join(messages.map((message) => message.id))})`,
      prisma.$queryRaw<{ messageId: string; id: string; title: string; kind: "task" | "decision" }[]>`
      SELECT link."messageId", COALESCE(t."id", d."id") AS "id", COALESCE(t."title", d."title") AS "title", CASE WHEN t."id" IS NOT NULL THEN 'task' ELSE 'decision' END AS "kind"
      FROM "MessageWorkLink" link JOIN "Message" msg ON msg."id" = link."messageId"
      JOIN "Channel" c ON c."id" = msg."channelId" AND c."workspaceId" = link."workspaceId" AND c."projectId" IS NOT NULL
      LEFT JOIN "Task" t ON t."id" = link."taskId" AND t."workspaceId" = c."workspaceId" AND t."projectId" = c."projectId"
      LEFT JOIN "Decision" d ON d."id" = link."decisionId" AND d."workspaceId" = c."workspaceId" AND d."projectId" = c."projectId"
      JOIN "WorkspaceMember" wm ON wm."workspaceId" = c."workspaceId" AND wm."userId" = ${session.user.id}
      LEFT JOIN "ProjectMember" pm ON pm."projectId" = c."projectId" AND pm."workspaceId" = c."workspaceId" AND pm."userId" = wm."userId"
      LEFT JOIN "ProjectRole" pr ON pr."id" = pm."roleId" AND pr."projectId" = pm."projectId" AND pr."workspaceId" = pm."workspaceId"
      WHERE c."id" = ${id} AND c."workspaceId" = ${active.workspaceId} AND NOT c."isPrivate"
        AND (wm."role" = 'ADMIN' OR ('view_chat' = ANY(pr."permissions") AND 'view_work' = ANY(pr."permissions")))
        AND (t."id" IS NOT NULL OR d."id" IS NOT NULL) AND link."messageId" IN (${Prisma.join(messages.map((message) => message.id))})`,
    ]) : [[], []];
    const byMessage = new Map(documents.map((item) => [item.messageId, { id: item.id, title: item.title }]));
    const workByMessage = new Map(work.map(({ messageId, ...item }) => [messageId, item]));
    return NextResponse.json(messages.map((message) => ({ ...message, document: byMessage.get(message.id) ?? null, work: workByMessage.get(message.id) ?? null })), { status: 200, headers: { "X-Messages-Read-Through": readThrough.toISOString(), "X-Messages-Has-More": String(hasMore), ...(unread[0] ? { "X-Messages-Unread-Since": unread[0].createdAt.toISOString() } : {}), "Cache-Control": "no-store" } });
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
    const body = await readBoundedJson(req, CHAT_JSON_BODY_MAX_BYTES);
    if ("error" in body) return NextResponse.json({ error: body.error === "too_large" ? "Message request is too large" : "Invalid message" }, { status: body.error === "too_large" ? 413 : 400 });
    if (!body.value || typeof body.value !== "object" || Array.isArray(body.value)) return NextResponse.json({ error: "Invalid message" }, { status: 400 });
    const candidate = body.value as Record<string, unknown>;
    const targets = [candidate.documentId, candidate.taskId, candidate.decisionId].filter((value) => value !== undefined);

    if (typeof candidate.content !== "string" || (!candidate.content.trim() && !targets.length) || candidate.content.length > 4000 || targets.length > 1 || targets.some((value) => typeof value !== "string" || !value || value.length > 128)) {
      return NextResponse.json(
        { error: "Add a message or one project item; messages can have at most 4000 characters" },
        { status: 400 },
      );
    }
    const { content, documentId, taskId, decisionId } = candidate as { content: string; documentId?: string; taskId?: string; decisionId?: string };

    const channel = await prisma.channel.findFirst({
      where: { id, workspaceId: active.workspaceId, ...channelScope(session.user.id, "send_messages") },
      select: { id: true, workspaceId: true, projectId: true },
    });

    if (!channel) {
      return NextResponse.json({ error: "Channel not found" }, { status: 404 });
    }

    const message = await prisma.$transaction(async (tx) => {
      if (channel.projectId) await lockProjectPermission(tx, session.user.id, channel.workspaceId, channel.projectId, "send_messages");
      else await lockWorkspaceWrite(tx, session.user.id, channel.workspaceId);
      const stillAvailable = await tx.channel.findFirst({
        where: { id, workspaceId: channel.workspaceId, projectId: channel.projectId, isPrivate: false },
        select: { id: true },
      });
      if (!stillAvailable) return null;
      if (targets.length && channel.projectId) await lockProjectPermission(tx, session.user.id, channel.workspaceId, channel.projectId, "view_work");
      const document = documentId && channel.projectId ? await tx.document.findFirst({ where: { id: documentId, workspaceId: channel.workspaceId, projectId: channel.projectId }, select: { id: true, title: true } }) : null;
      if (documentId && !document) return null;
      const task = taskId && channel.projectId ? await tx.task.findFirst({ where: { id: taskId, workspaceId: channel.workspaceId, projectId: channel.projectId }, select: { id: true, title: true } }) : null;
      const decision = decisionId && channel.projectId ? await tx.decision.findFirst({ where: { id: decisionId, workspaceId: channel.workspaceId, projectId: channel.projectId }, select: { id: true, title: true } }) : null;
      if ((taskId && !task) || (decisionId && !decision)) return null;
      const created = await tx.message.create({
        data: { content: content.trim(), authorId: session.user.id, channelId: id },
        include: { author: { select: { id: true, name: true, image: true } } },
      });
      if (document) await tx.$executeRaw`INSERT INTO "MessageDocument" ("messageId", "documentId", "workspaceId") VALUES (${created.id}, ${document.id}, ${channel.workspaceId})`;
      if (task || decision) await tx.$executeRaw`INSERT INTO "MessageWorkLink" ("messageId", "workspaceId", "taskId", "decisionId") VALUES (${created.id}, ${channel.workspaceId}, ${task?.id ?? null}, ${decision?.id ?? null})`;
      return { ...created, document, work: task ? { ...task, kind: "task" as const } : decision ? { ...decision, kind: "decision" as const } : null };
    });
    if (!message) return NextResponse.json({ error: "Channel or project item not found" }, { status: 404 });

    // Push plain-text messages directly over Socket.IO so receivers avoid an extra HTTP GET round-trip.
    // Messages with work/document links send only the messageId so each viewer fetches permission-checked titles.
    if (!message.document && !message.work) {
      publishChatChange(id, message.id, {
        id: message.id,
        content: message.content,
        createdAt: message.createdAt.toISOString(),
        updatedAt: message.updatedAt.toISOString(),
        authorId: message.authorId,
        channelId: message.channelId,
        author: message.author,
        document: null,
        work: null,
      });
    } else {
      publishChatChange(id, message.id);
    }

    // Fan out notification rows asynchronously after responding to keep send latency low.
    after(async () => {
      try {
        await notifyWorkspace(prisma, { workspaceId: channel.workspaceId, actorId: session.user.id, type: "CHAT_MESSAGE", channelId: id });
      } catch (notifyError) {
        logger.error("Failed to create chat notifications", { error: notifyError });
      }
    });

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
