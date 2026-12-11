CREATE UNIQUE INDEX "AppNotification_unread_document_group" ON "AppNotification" ("recipientId", "documentId") WHERE "type" = 'DOCUMENT_UPDATED' AND "readAt" IS NULL;
