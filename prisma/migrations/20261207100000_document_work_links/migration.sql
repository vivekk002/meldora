CREATE TABLE "DocumentTaskLink" (
  "workspaceId" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentTaskLink_pkey" PRIMARY KEY ("documentId", "taskId"),
  CONSTRAINT "DocumentTaskLink_document_fkey" FOREIGN KEY ("documentId", "workspaceId") REFERENCES "Document"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "DocumentTaskLink_task_fkey" FOREIGN KEY ("taskId", "workspaceId") REFERENCES "Task"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "DocumentTaskLink_workspace_task_idx" ON "DocumentTaskLink" ("workspaceId", "taskId");

CREATE TABLE "MessageDocument" (
  "messageId" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  CONSTRAINT "MessageDocument_pkey" PRIMARY KEY ("messageId"),
  CONSTRAINT "MessageDocument_message_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MessageDocument_document_fkey" FOREIGN KEY ("documentId", "workspaceId") REFERENCES "Document"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "MessageDocument_workspace_document_idx" ON "MessageDocument" ("workspaceId", "documentId");
