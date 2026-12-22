import "server-only";
import type { Prisma } from "@prisma/client";

type EventType = "CHAT_MESSAGE" | "TASK_ASSIGNED" | "DOCUMENT_COMMENT" | "TASK_STATUS" | "DECISION_CREATED" | "DECISION_STATUS" | "MEMBER_JOINED" | "ROLE_CHANGED" | "DOCUMENT_LINKED" | "DOCUMENT_UPDATED";
type Event = { workspaceId: string; actorId: string; type: EventType; taskId?: string; documentId?: string; decisionId?: string; channelId?: string; recipientId?: string; adminsOnly?: boolean };

/** Persist notifications with the change that caused them. Current membership is rechecked on read. */
export async function notifyWorkspace(tx: Prisma.TransactionClient, event: Event) {
  const { workspaceId, actorId, type } = event;
  if (type === "CHAT_MESSAGE") {
    if (!event.channelId) throw new Error("Chat notification requires a channel");
    await tx.$executeRaw`INSERT INTO "AppNotification" ("id", "workspaceId", "recipientId", "actorId", "type", "channelId")
      SELECT md5(random()::text || clock_timestamp()::text || m."userId"), ${workspaceId}, m."userId", ${actorId}, ${type}, ${event.channelId}
      FROM "WorkspaceMember" m JOIN "Channel" c ON c."id" = ${event.channelId} AND c."workspaceId" = m."workspaceId"
      LEFT JOIN "ProjectMember" pm ON pm."projectId" = c."projectId" AND pm."workspaceId" = c."workspaceId" AND pm."userId" = m."userId"
      LEFT JOIN "ProjectRole" pr ON pr."id" = pm."roleId" AND pr."projectId" = pm."projectId" AND pr."workspaceId" = pm."workspaceId"
      WHERE m."workspaceId" = ${workspaceId} AND m."userId" <> ${actorId} AND (c."projectId" IS NULL OR m."role" = 'ADMIN' OR 'view_chat' = ANY(pr."permissions")) ORDER BY m."userId"
      ON CONFLICT ("recipientId", "channelId") WHERE "type" = 'CHAT_MESSAGE' AND "readAt" IS NULL
      DO UPDATE SET "actorId" = EXCLUDED."actorId", "messageCount" = "AppNotification"."messageCount" + 1, "updatedAt" = CURRENT_TIMESTAMP`;
    return;
  }
  if (type === "DOCUMENT_UPDATED") {
    if (!event.documentId) throw new Error("Document notification requires a document");
    await tx.$executeRaw`INSERT INTO "AppNotification" ("id", "workspaceId", "recipientId", "actorId", "type", "documentId")
      SELECT md5(random()::text || clock_timestamp()::text || m."userId"), ${workspaceId}, m."userId", ${actorId}, ${type}, ${event.documentId}
      FROM "WorkspaceMember" m WHERE m."workspaceId" = ${workspaceId} AND m."userId" <> ${actorId} ORDER BY m."userId"
      ON CONFLICT ("recipientId", "documentId") WHERE "type" = 'DOCUMENT_UPDATED' AND "readAt" IS NULL
      DO UPDATE SET "actorId" = EXCLUDED."actorId", "messageCount" = "AppNotification"."messageCount" + 1, "updatedAt" = CURRENT_TIMESTAMP`;
    return;
  }
  await tx.$executeRaw`INSERT INTO "AppNotification" ("id", "workspaceId", "recipientId", "actorId", "type", "taskId", "documentId", "decisionId", "channelId")
    SELECT md5(random()::text || clock_timestamp()::text || m."userId"), ${workspaceId}, m."userId", ${actorId}, ${type}, ${event.taskId ?? null}, ${event.documentId ?? null}, ${event.decisionId ?? null}, ${event.channelId ?? null}
    FROM "WorkspaceMember" m WHERE m."workspaceId" = ${workspaceId} AND m."userId" <> ${actorId}
      AND (${event.recipientId ?? null}::text IS NULL OR m."userId" = ${event.recipientId ?? null})
      AND (${event.adminsOnly ?? false} = false OR m."role" = 'ADMIN') ORDER BY m."userId"`;
}
