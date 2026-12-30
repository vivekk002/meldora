-- Ensure composite unique key exists on GitHubDeploymentReference for workspace-scoped FK
DO $$ BEGIN
    CREATE UNIQUE INDEX IF NOT EXISTS "GitHubDeploymentReference_id_workspaceId_key" ON "GitHubDeploymentReference"("id", "workspaceId");
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "GitHubDeploymentLink" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "deploymentId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GitHubDeploymentLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "GitHubDeploymentLink_taskId_deploymentId_key" ON "GitHubDeploymentLink"("taskId", "deploymentId");
CREATE INDEX IF NOT EXISTS "GitHubDeploymentLink_workspaceId_taskId_idx" ON "GitHubDeploymentLink"("workspaceId", "taskId");
CREATE INDEX IF NOT EXISTS "GitHubDeploymentLink_workspaceId_deploymentId_idx" ON "GitHubDeploymentLink"("workspaceId", "deploymentId");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "GitHubDeploymentLink"
        ADD CONSTRAINT "GitHubDeploymentLink_workspaceId_fkey"
        FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "GitHubDeploymentLink"
        ADD CONSTRAINT "GitHubDeploymentLink_taskId_workspaceId_fkey"
        FOREIGN KEY ("taskId", "workspaceId") REFERENCES "Task"("id", "workspaceId")
        ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "GitHubDeploymentLink"
        ADD CONSTRAINT "GitHubDeploymentLink_deploymentId_workspaceId_fkey"
        FOREIGN KEY ("deploymentId", "workspaceId") REFERENCES "GitHubDeploymentReference"("id", "workspaceId")
        ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "GitHubDeploymentLink"
        ADD CONSTRAINT "GitHubDeploymentLink_createdById_fkey"
        FOREIGN KEY ("createdById") REFERENCES "User"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
