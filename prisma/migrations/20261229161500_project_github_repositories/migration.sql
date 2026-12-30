-- CreateTable
CREATE TABLE IF NOT EXISTS "ProjectGitHubRepository" (
    "projectId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "repositoryMappingId" TEXT NOT NULL,
    "linkedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectGitHubRepository_pkey" PRIMARY KEY ("projectId","repositoryMappingId")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProjectGitHubRepository_workspaceId_projectId_idx" ON "ProjectGitHubRepository"("workspaceId", "projectId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProjectGitHubRepository_workspaceId_repositoryMappingId_idx" ON "ProjectGitHubRepository"("workspaceId", "repositoryMappingId");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "ProjectGitHubRepository"
        ADD CONSTRAINT "ProjectGitHubRepository_projectId_workspaceId_fkey"
        FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId")
        ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "ProjectGitHubRepository"
        ADD CONSTRAINT "ProjectGitHubRepository_repositoryMappingId_workspaceId_fkey"
        FOREIGN KEY ("repositoryMappingId", "workspaceId") REFERENCES "WorkspaceGitHubRepository"("id", "workspaceId")
        ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "ProjectGitHubRepository"
        ADD CONSTRAINT "ProjectGitHubRepository_linkedById_fkey"
        FOREIGN KEY ("linkedById") REFERENCES "User"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
