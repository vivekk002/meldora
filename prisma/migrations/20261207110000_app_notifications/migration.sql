CREATE TABLE "AppNotification" (
  "id" TEXT PRIMARY KEY,
  "workspaceId" TEXT NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
  "recipientId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "actorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "type" TEXT NOT NULL,
  "taskId" TEXT REFERENCES "Task"("id") ON DELETE CASCADE,
  "documentId" TEXT REFERENCES "Document"("id") ON DELETE CASCADE,
  "decisionId" TEXT REFERENCES "Decision"("id") ON DELETE CASCADE,
  "channelId" TEXT REFERENCES "Channel"("id") ON DELETE CASCADE,
  "messageCount" INTEGER NOT NULL DEFAULT 1,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "AppNotification_recipientId_readAt_updatedAt_idx" ON "AppNotification" ("recipientId", "readAt", "updatedAt");
CREATE UNIQUE INDEX "AppNotification_unread_chat_group" ON "AppNotification" ("recipientId", "channelId") WHERE "type" = 'CHAT_MESSAGE' AND "readAt" IS NULL;
