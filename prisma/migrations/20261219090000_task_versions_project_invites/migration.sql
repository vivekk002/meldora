ALTER TABLE "Task" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Invitation"
  ADD COLUMN "projectId" TEXT,
  ADD COLUMN "projectRoleId" TEXT,
  ADD CONSTRAINT "Invitation_project_pair_check"
    CHECK (("projectId" IS NULL) = ("projectRoleId" IS NULL)),
  ADD CONSTRAINT "Invitation_projectRoleId_projectId_workspaceId_fkey"
    FOREIGN KEY ("projectRoleId", "projectId", "workspaceId")
    REFERENCES "ProjectRole" ("id", "projectId", "workspaceId")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "Invitation_projectRoleId_projectId_workspaceId_idx"
  ON "Invitation" ("projectRoleId", "projectId", "workspaceId");
