-- CreateEnum
CREATE TYPE "DecisionStatus" AS ENUM ('DRAFT', 'DECIDED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "DecisionLinkType" AS ENUM ('EXPLAINS_TASK', 'DOCUMENTED_IN');

-- CreateTable
CREATE TABLE "Decision" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "context" TEXT,
    "question" TEXT,
    "alternatives" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "outcome" TEXT,
    "rationale" TEXT,
    "status" "DecisionStatus" NOT NULL DEFAULT 'DRAFT',
    "effectiveDate" DATE,
    "reviewDate" DATE,
    "decidedAt" TIMESTAMP(3),
    "creatorId" TEXT NOT NULL,
    "ownerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Decision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DecisionParticipant" (
    "decisionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "DecisionParticipant_pkey" PRIMARY KEY ("decisionId","userId")
);

-- CreateTable
CREATE TABLE "DecisionLink" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "decisionId" TEXT NOT NULL,
    "type" "DecisionLinkType" NOT NULL,
    "taskId" TEXT,
    "documentId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DecisionLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DecisionRevision" (
    "id" TEXT NOT NULL,
    "decisionId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DecisionRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DecisionReplacement" (
    "decisionId" TEXT NOT NULL,
    "replacementId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,

    CONSTRAINT "DecisionReplacement_pkey" PRIMARY KEY ("decisionId")
);

-- CreateIndex
CREATE INDEX "Decision_workspaceId_status_updatedAt_idx" ON "Decision"("workspaceId", "status", "updatedAt");

-- CreateIndex
CREATE INDEX "Decision_ownerId_idx" ON "Decision"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Decision_id_workspaceId_key" ON "Decision"("id", "workspaceId");

-- CreateIndex
CREATE INDEX "DecisionParticipant_userId_idx" ON "DecisionParticipant"("userId");

-- CreateIndex
CREATE INDEX "DecisionLink_workspaceId_idx" ON "DecisionLink"("workspaceId");

-- CreateIndex
CREATE INDEX "DecisionLink_taskId_workspaceId_idx" ON "DecisionLink"("taskId", "workspaceId");

-- CreateIndex
CREATE INDEX "DecisionLink_documentId_workspaceId_idx" ON "DecisionLink"("documentId", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "DecisionLink_decisionId_taskId_type_key" ON "DecisionLink"("decisionId", "taskId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "DecisionLink_decisionId_documentId_type_key" ON "DecisionLink"("decisionId", "documentId", "type");

-- CreateIndex
CREATE INDEX "DecisionRevision_decisionId_createdAt_idx" ON "DecisionRevision"("decisionId", "createdAt");

-- CreateIndex
CREATE INDEX "DecisionReplacement_replacementId_workspaceId_idx" ON "DecisionReplacement"("replacementId", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "DecisionReplacement_decisionId_workspaceId_key" ON "DecisionReplacement"("decisionId", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "Document_id_workspaceId_key" ON "Document"("id", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "Task_id_workspaceId_key" ON "Task"("id", "workspaceId");

-- AddForeignKey
ALTER TABLE "Decision" ADD CONSTRAINT "Decision_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Decision" ADD CONSTRAINT "Decision_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Decision" ADD CONSTRAINT "Decision_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisionParticipant" ADD CONSTRAINT "DecisionParticipant_decisionId_fkey" FOREIGN KEY ("decisionId") REFERENCES "Decision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisionParticipant" ADD CONSTRAINT "DecisionParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisionLink" ADD CONSTRAINT "DecisionLink_decisionId_workspaceId_fkey" FOREIGN KEY ("decisionId", "workspaceId") REFERENCES "Decision"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisionLink" ADD CONSTRAINT "DecisionLink_taskId_workspaceId_fkey" FOREIGN KEY ("taskId", "workspaceId") REFERENCES "Task"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisionLink" ADD CONSTRAINT "DecisionLink_documentId_workspaceId_fkey" FOREIGN KEY ("documentId", "workspaceId") REFERENCES "Document"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisionLink" ADD CONSTRAINT "DecisionLink_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisionRevision" ADD CONSTRAINT "DecisionRevision_decisionId_fkey" FOREIGN KEY ("decisionId") REFERENCES "Decision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisionRevision" ADD CONSTRAINT "DecisionRevision_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisionReplacement" ADD CONSTRAINT "DecisionReplacement_decisionId_workspaceId_fkey" FOREIGN KEY ("decisionId", "workspaceId") REFERENCES "Decision"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisionReplacement" ADD CONSTRAINT "DecisionReplacement_replacementId_workspaceId_fkey" FOREIGN KEY ("replacementId", "workspaceId") REFERENCES "Decision"("id", "workspaceId") ON DELETE NO ACTION ON UPDATE CASCADE;

-- Each typed link has exactly one target, and the type matches that target.
ALTER TABLE "DecisionLink" ADD CONSTRAINT "DecisionLink_target_check" CHECK (
  ("type" = 'EXPLAINS_TASK' AND "taskId" IS NOT NULL AND "documentId" IS NULL)
  OR ("type" = 'DOCUMENTED_IN' AND "documentId" IS NOT NULL AND "taskId" IS NULL)
);

-- A decision cannot directly replace itself. Longer cycles require service validation.
ALTER TABLE "DecisionReplacement" ADD CONSTRAINT "DecisionReplacement_not_self_check" CHECK ("decisionId" <> "replacementId");

-- Published decisions must retain the minimum decision record.
ALTER TABLE "Decision" ADD CONSTRAINT "Decision_published_fields_check" CHECK (
  "status" = 'DRAFT' OR (
    length(btrim("title")) > 0 AND "question" IS NOT NULL AND length(btrim("question")) > 0
    AND "outcome" IS NOT NULL AND length(btrim("outcome")) > 0
    AND "rationale" IS NOT NULL AND length(btrim("rationale")) > 0
    AND "ownerId" IS NOT NULL AND "decidedAt" IS NOT NULL
  )
);

