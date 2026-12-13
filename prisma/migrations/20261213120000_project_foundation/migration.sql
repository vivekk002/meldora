BEGIN;

CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Project_id_workspaceId_key" ON "Project"("id", "workspaceId");
CREATE INDEX "Project_workspaceId_idx" ON "Project"("workspaceId");

ALTER TABLE "Project" ADD CONSTRAINT "Project_workspaceId_fkey"
    FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ProjectRole" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    CONSTRAINT "ProjectRole_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ProjectRole_id_projectId_workspaceId_key" ON "ProjectRole"("id", "projectId", "workspaceId");
CREATE UNIQUE INDEX "ProjectRole_projectId_name_key" ON "ProjectRole"("projectId", "name");
ALTER TABLE "ProjectRole" ADD CONSTRAINT "ProjectRole_projectId_workspaceId_fkey"
    FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ProjectMember" (
    "projectId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    CONSTRAINT "ProjectMember_pkey" PRIMARY KEY ("projectId", "userId")
);
CREATE INDEX "ProjectMember_userId_workspaceId_idx" ON "ProjectMember"("userId", "workspaceId");
ALTER TABLE "ProjectMember" ADD CONSTRAINT "ProjectMember_projectId_workspaceId_fkey"
    FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectMember" ADD CONSTRAINT "ProjectMember_roleId_projectId_workspaceId_fkey"
    FOREIGN KEY ("roleId", "projectId", "workspaceId") REFERENCES "ProjectRole"("id", "projectId", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProjectMember" ADD CONSTRAINT "ProjectMember_userId_workspaceId_fkey"
    FOREIGN KEY ("userId", "workspaceId") REFERENCES "WorkspaceMember"("userId", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing work remains in its workspace, but is assigned to its default project.
-- IDs are derived only from existing workspace IDs; no existing records are deleted.
INSERT INTO "Project" ("id", "workspaceId", "name", "isDefault", "updatedAt")
SELECT 'default_project_' || md5(w."id"), w."id", 'General', true, CURRENT_TIMESTAMP
FROM "Workspace" w;

INSERT INTO "ProjectRole" ("id", "projectId", "workspaceId", "name", "permissions")
SELECT 'default_role_' || md5(w."id" || ':' || r.role_name),
       'default_project_' || md5(w."id"), w."id", r.role_name, r.permissions
FROM "Workspace" w
CROSS JOIN (VALUES
    ('Admin', ARRAY['view_work','manage_tasks','manage_documents','manage_decisions','view_chat','send_messages','manage_channels','manage_members','manage_roles','manage_github']::text[]),
    ('Member', ARRAY['view_work','manage_tasks','manage_documents','manage_decisions','view_chat','send_messages','manage_channels']::text[]),
    ('Viewer', ARRAY['view_work','view_chat']::text[])
) AS r(role_name, permissions);

INSERT INTO "ProjectMember" ("projectId", "workspaceId", "userId", "roleId")
SELECT 'default_project_' || md5(wm."workspaceId"), wm."workspaceId", wm."userId",
       'default_role_' || md5(wm."workspaceId" || ':' || CASE wm."role"::text
           WHEN 'ADMIN' THEN 'Admin' WHEN 'MEMBER' THEN 'Member' ELSE 'Viewer' END)
FROM "WorkspaceMember" wm;

ALTER TABLE "Task" ADD COLUMN "projectId" TEXT;
ALTER TABLE "Document" ADD COLUMN "projectId" TEXT;
ALTER TABLE "Decision" ADD COLUMN "projectId" TEXT;
ALTER TABLE "Channel" ADD COLUMN "projectId" TEXT;

UPDATE "Task" SET "projectId" = 'default_project_' || md5("workspaceId");
UPDATE "Document" SET "projectId" = 'default_project_' || md5("workspaceId");
UPDATE "Decision" SET "projectId" = 'default_project_' || md5("workspaceId");
-- Existing channels remain workspace-wide and therefore retain NULL projectId.

CREATE INDEX "Task_projectId_workspaceId_idx" ON "Task"("projectId", "workspaceId");
CREATE INDEX "Document_projectId_workspaceId_idx" ON "Document"("projectId", "workspaceId");
CREATE INDEX "Decision_projectId_workspaceId_idx" ON "Decision"("projectId", "workspaceId");
CREATE INDEX "Channel_projectId_workspaceId_idx" ON "Channel"("projectId", "workspaceId");

ALTER TABLE "Task" ADD CONSTRAINT "Task_projectId_workspaceId_fkey"
    FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Document" ADD CONSTRAINT "Document_projectId_workspaceId_fkey"
    FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Decision" ADD CONSTRAINT "Decision_projectId_workspaceId_fkey"
    FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Channel" ADD CONSTRAINT "Channel_projectId_workspaceId_fkey"
    FOREIGN KEY ("projectId", "workspaceId") REFERENCES "Project"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
