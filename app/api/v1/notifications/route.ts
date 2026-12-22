import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";
import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { Prisma } from "@prisma/client";
import { reviewLabel, reviewWindow } from "@/lib/decision-reviews";
import { projectPermissionScope } from "@/lib/active-project";

type AppItem = { id: string; readAt: Date | null; createdAt: Date; actor: string | null; workspaceId: string; workspace: string; projectId: string | null; type: string; title: string | null; resourceId: string | null; messageCount: number };

export async function GET(request?: Request) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const pageText = request ? new URL(request.url).searchParams.get("page") : null;
  const page = pageText && /^\d{1,3}$/.test(pageText) ? Math.min(Number(pageText), 100) : 0;
  const pageSize = 30;
  const fetchLimit = (page + 1) * pageSize + 1;
  const scope = {
    recipientId: session.user.id,
    workspace: { members: { some: { userId: session.user.id } } },
    OR: [
      { activity: { task: { is: { project: { is: projectPermissionScope(session.user.id, "view_work") } } } } },
      { activity: { document: { is: { project: { is: projectPermissionScope(session.user.id, "view_work") } } } } },
    ],
  };
  const identity = await currentUser();
  const email = identity?.primaryEmailAddress;
  const verifiedEmail = email?.verification?.status === "verified" ? email.emailAddress : null;
  const projectVisible = (projectId: Prisma.Sql, permission = "view_work") => Prisma.sql`EXISTS (SELECT 1 FROM "Project" p JOIN "WorkspaceMember" wm ON wm."workspaceId" = p."workspaceId" AND wm."userId" = ${session.user.id} LEFT JOIN "ProjectMember" pm ON pm."projectId" = p."id" AND pm."workspaceId" = p."workspaceId" AND pm."userId" = wm."userId" LEFT JOIN "ProjectRole" pr ON pr."id" = pm."roleId" AND pr."projectId" = p."id" AND pr."workspaceId" = p."workspaceId" WHERE p."id" = ${projectId} AND p."workspaceId" = n."workspaceId" AND (wm."role" = 'ADMIN' OR ${permission} = ANY(pr."permissions")))`;
  const accessible = Prisma.sql`n."recipientId" = ${session.user.id}
    AND EXISTS (SELECT 1 FROM "WorkspaceMember" wm WHERE wm."workspaceId" = n."workspaceId" AND wm."userId" = ${session.user.id})
    AND CASE
      WHEN n."type" = 'CHAT_MESSAGE' THEN c."id" IS NOT NULL AND c."isPrivate" = false AND c."workspaceId" = n."workspaceId" AND (c."projectId" IS NULL OR ${projectVisible(Prisma.sql`c."projectId"`, "view_chat")})
      WHEN n."type" IN ('TASK_STATUS', 'TASK_ASSIGNED') THEN t."id" IS NOT NULL AND t."workspaceId" = n."workspaceId" AND ${projectVisible(Prisma.sql`t."projectId"`)}
      WHEN n."type" IN ('DECISION_CREATED', 'DECISION_STATUS') THEN dec."id" IS NOT NULL AND dec."workspaceId" = n."workspaceId" AND ${projectVisible(Prisma.sql`dec."projectId"`)}
      WHEN n."type" IN ('DOCUMENT_LINKED', 'DOCUMENT_UPDATED', 'DOCUMENT_COMMENT') THEN d."id" IS NOT NULL AND d."workspaceId" = n."workspaceId" AND ${projectVisible(Prisma.sql`d."projectId"`)}
      WHEN n."type" IN ('MEMBER_JOINED', 'ROLE_CHANGED') THEN true
      ELSE false END`;
  const joins = Prisma.sql`FROM "AppNotification" n JOIN "Workspace" w ON w."id" = n."workspaceId" JOIN "User" actor ON actor."id" = n."actorId"
    LEFT JOIN "Task" t ON t."id" = n."taskId" LEFT JOIN "Document" d ON d."id" = n."documentId" LEFT JOIN "Decision" dec ON dec."id" = n."decisionId" LEFT JOIN "Channel" c ON c."id" = n."channelId"`;
  const reviewScope = {
    ownerId: session.user.id, status: "DECIDED" as const, reviewDate: { lte: reviewWindow().end },
    project: { is: projectPermissionScope(session.user.id, "view_work") },
    workspace: { members: { some: { userId: session.user.id } } },
  };
  const [items, unread, invitations, appItems, appUnread, reviews, reviewCount] = await Promise.all([
    prisma.notification.findMany({
      where: scope,
      orderBy: { createdAt: "desc" }, take: fetchLimit,
      include: { activity: { include: { user: { select: { name: true } }, task: { select: { id: true, title: true, projectId: true } }, document: { select: { id: true, title: true, projectId: true } } } }, workspace: { select: { name: true } } },
    }),
    prisma.notification.count({ where: { ...scope, readAt: null } }),
    verifiedEmail ? prisma.invitation.findMany({
      where: { email: { equals: verifiedEmail, mode: "insensitive" }, expiresAt: { gt: new Date() }, workspace: { members: { none: { userId: session.user.id } } } },
      select: { id: true, token: true, createdAt: true, workspace: { select: { name: true } } },
      orderBy: { createdAt: "desc" }, take: fetchLimit,
    }) : Promise.resolve([]),
    prisma.$queryRaw<AppItem[]>`SELECT n."id", n."readAt", n."updatedAt" AS "createdAt", actor."name" AS "actor", n."workspaceId", w."name" AS "workspace", n."type", n."messageCount", CASE WHEN n."type" = 'CHAT_MESSAGE' THEN c."projectId" WHEN n."type" IN ('DOCUMENT_LINKED', 'DOCUMENT_UPDATED', 'DOCUMENT_COMMENT') THEN d."projectId" ELSE COALESCE(t."projectId", dec."projectId") END AS "projectId", CASE WHEN n."type" IN ('DOCUMENT_LINKED', 'DOCUMENT_UPDATED', 'DOCUMENT_COMMENT') THEN d."title" ELSE COALESCE(t."title", dec."title", c."name") END AS "title", CASE WHEN n."type" IN ('DOCUMENT_LINKED', 'DOCUMENT_UPDATED', 'DOCUMENT_COMMENT') THEN n."documentId" ELSE COALESCE(n."taskId", n."decisionId", n."channelId") END AS "resourceId" ${joins} WHERE ${accessible} ORDER BY n."updatedAt" DESC, n."id" DESC LIMIT ${fetchLimit}`,
    prisma.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*) AS "count" ${joins} WHERE ${accessible} AND n."readAt" IS NULL`,
    prisma.decision.findMany({
      where: reviewScope, orderBy: [{ reviewDate: "asc" }, { id: "asc" }], take: fetchLimit,
      select: { id: true, title: true, reviewDate: true, projectId: true, workspaceId: true, workspace: { select: { name: true } } },
    }),
    prisma.decision.count({ where: reviewScope }),
  ]);
  const invitationCount = verifiedEmail ? await prisma.invitation.count({ where: { email: { equals: verifiedEmail, mode: "insensitive" }, expiresAt: { gt: new Date() }, workspace: { members: { none: { userId: session.user.id } } } } }) : 0;
  const newItems = appItems.map((item) => ({ ...item, actor: item.actor || "A teammate", title: item.title || "", href: item.type === "CHAT_MESSAGE" ? `/dashboard/chat?${item.projectId ? `scope=project&project=${encodeURIComponent(item.projectId)}&` : ""}channel=${encodeURIComponent(item.resourceId!)}` : item.type.startsWith("TASK_") ? `/dashboard/tasks?task=${encodeURIComponent(item.resourceId!)}` : item.type.startsWith("DOCUMENT_") ? `/dashboard/documents/${encodeURIComponent(item.resourceId!)}` : item.type.startsWith("DECISION_") ? `/dashboard/decisions?decision=${encodeURIComponent(item.resourceId!)}` : "/dashboard/team", source: "app" }));
  const reminders = reviews.map(d => ({
    id: "review-" + d.id, type: "DECISION_REVIEW", title: d.title, actor: "", readAt: null,
    workspaceId: d.workspaceId, workspace: d.workspace.name, projectId: d.projectId,
    review: reviewLabel(d.reviewDate!.toISOString()), href: `/dashboard/decisions?decision=${encodeURIComponent(d.id)}`,
  }));
  const activity = [...invitations.map((inv) => ({ id: inv.id, readAt: null, createdAt: inv.createdAt, actor: "", workspaceId: null, workspace: inv.workspace.name, type: "INVITATION", title: "", href: `/invite/${encodeURIComponent(inv.token)}` })), ...newItems, ...items.map((n) => ({
    id: n.id, readAt: n.readAt, createdAt: n.createdAt,
    actor: n.activity.user.name || "A teammate", workspaceId: n.workspaceId, workspace: n.workspace.name,
    projectId: n.activity.task?.projectId ?? n.activity.document?.projectId ?? null,
    type: n.activity.type,
    title: n.activity.task?.title ?? n.activity.document?.title,
    href: n.activity.task ? `/dashboard/tasks?task=${encodeURIComponent(n.activity.task.id)}` : `/dashboard/documents/${encodeURIComponent(n.activity.document!.id)}`,
  }))].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id));
  const combined = [...reminders, ...activity];
  return NextResponse.json({ unread: unread + reviewCount + invitationCount + Number(appUnread[0]?.count ?? 0), items: combined.slice(page * pageSize, (page + 1) * pageSize), hasMore: combined.length > (page + 1) * pageSize });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const input = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in input && input.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  const body = ("value" in input ? input.value : null) as { channelId?: unknown; through?: unknown; id?: unknown; source?: unknown } | null;
  if (typeof body?.channelId === "string" && body.channelId.length > 0 && body.channelId.length <= 128) {
    const through = typeof body.through === "string" ? new Date(body.through) : null;
    if (!through || Number.isNaN(through.getTime())) return NextResponse.json({ error: "Invalid read time" }, { status: 400 });
    await prisma.$executeRaw`UPDATE "AppNotification" n SET "readAt" = CURRENT_TIMESTAMP WHERE n."recipientId" = ${session.user.id} AND n."channelId" = ${body.channelId} AND n."type" = 'CHAT_MESSAGE' AND n."readAt" IS NULL AND n."updatedAt" <= ${through} AND EXISTS (SELECT 1 FROM "Channel" c JOIN "WorkspaceMember" m ON m."workspaceId" = c."workspaceId" LEFT JOIN "ProjectMember" pm ON pm."projectId" = c."projectId" AND pm."workspaceId" = c."workspaceId" AND pm."userId" = m."userId" LEFT JOIN "ProjectRole" pr ON pr."id" = pm."roleId" AND pr."projectId" = pm."projectId" AND pr."workspaceId" = pm."workspaceId" WHERE c."id" = n."channelId" AND c."workspaceId" = n."workspaceId" AND c."isPrivate" = false AND m."userId" = ${session.user.id} AND (c."projectId" IS NULL OR m."role" = 'ADMIN' OR 'view_chat' = ANY(pr."permissions")))`;
    return NextResponse.json({ ok: true });
  }
  if (typeof body?.id !== "string" || body.id.length > 100) return NextResponse.json({ error: "Invalid notification" }, { status: 400 });
  if (body.source === "app") {
    const count = await prisma.$executeRaw`UPDATE "AppNotification" n SET "readAt" = CURRENT_TIMESTAMP WHERE n."id" = ${body.id} AND n."recipientId" = ${session.user.id} AND EXISTS (SELECT 1 FROM "WorkspaceMember" m WHERE m."workspaceId" = n."workspaceId" AND m."userId" = ${session.user.id})`;
    return count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const result = await prisma.notification.updateMany({
    where: { id: body.id, recipientId: session.user.id, workspace: { members: { some: { userId: session.user.id } } } },
    data: { readAt: new Date() },
  });
  return result.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
