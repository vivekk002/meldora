CREATE TABLE "DecisionReviewDelivery" (
  "decisionId" TEXT NOT NULL REFERENCES "Decision"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "ownerId" TEXT NOT NULL,
  "reviewDate" DATE NOT NULL,
  "stage" TEXT NOT NULL,
  "attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sentAt" TIMESTAMP(3),
  PRIMARY KEY ("decisionId", "ownerId", "reviewDate", "stage")
);
CREATE TABLE "TaskIssueLink" (
  "id" TEXT PRIMARY KEY,
  "workspaceId" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "repositoryMappingId" TEXT NOT NULL,
  "number" INTEGER NOT NULL CHECK ("number" > 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("taskId","workspaceId") REFERENCES "Task"("id","workspaceId") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("repositoryMappingId","workspaceId") REFERENCES "WorkspaceGitHubRepository"("id","workspaceId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TaskIssueLink_taskId_repositoryMappingId_number_key" ON "TaskIssueLink"("taskId","repositoryMappingId","number");
CREATE INDEX "TaskIssueLink_repositoryMappingId_number_idx" ON "TaskIssueLink"("repositoryMappingId","number");
