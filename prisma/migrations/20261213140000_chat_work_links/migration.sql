CREATE TABLE "MessageWorkLink" (
  "messageId" TEXT NOT NULL PRIMARY KEY,
  "workspaceId" TEXT NOT NULL,
  "taskId" TEXT,
  "decisionId" TEXT,
  CONSTRAINT "MessageWorkLink_one_target_check" CHECK (("taskId" IS NOT NULL)::int + ("decisionId" IS NOT NULL)::int = 1),
  CONSTRAINT "MessageWorkLink_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MessageWorkLink_taskId_workspaceId_fkey" FOREIGN KEY ("taskId", "workspaceId") REFERENCES "Task"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MessageWorkLink_decisionId_workspaceId_fkey" FOREIGN KEY ("decisionId", "workspaceId") REFERENCES "Decision"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "MessageWorkLink_workspaceId_taskId_idx" ON "MessageWorkLink"("workspaceId", "taskId");
CREATE INDEX "MessageWorkLink_workspaceId_decisionId_idx" ON "MessageWorkLink"("workspaceId", "decisionId");
