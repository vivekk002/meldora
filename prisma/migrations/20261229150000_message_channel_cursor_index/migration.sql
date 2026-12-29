-- CreateIndex
CREATE INDEX IF NOT EXISTS "Message_channelId_createdAt_id_idx" ON "Message"("channelId", "createdAt", "id");
