CREATE TABLE "InvitationEmailQuota" (
  "workspaceId" TEXT NOT NULL,
  "attempts" TIMESTAMP(3)[] NOT NULL DEFAULT ARRAY[]::TIMESTAMP(3)[],
  CONSTRAINT "InvitationEmailQuota_pkey" PRIMARY KEY ("workspaceId"),
  CONSTRAINT "InvitationEmailQuota_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
