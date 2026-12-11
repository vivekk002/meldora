CREATE TYPE "GitHubConnectionStatus" AS ENUM ('PENDING', 'CONNECTED', 'ACCESS_LOST', 'DISCONNECTED');
CREATE TYPE "GitHubRepositoryMappingStatus" AS ENUM ('ACTIVE', 'ACCESS_LOST', 'DISCONNECTED');
CREATE TYPE "GitHubOAuthFlow" AS ENUM ('USER_AUTHORIZATION', 'APP_INSTALLATION');
CREATE TYPE "GitHubWebhookDeliveryStatus" AS ENUM ('RECEIVED', 'PROCESSING', 'PROCESSED', 'RETRY', 'FAILED');

CREATE TABLE "GitHubUserAuthorization" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "githubUserId" TEXT NOT NULL,
    "githubLogin" TEXT NOT NULL,
    "accessTokenSecretRef" TEXT NOT NULL,
    "refreshTokenSecretRef" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scopes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "verifiedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GitHubUserAuthorization_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GitHubConnectionAttempt" (
    "id" TEXT NOT NULL,
    "stateHash" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "flow" "GitHubOAuthFlow" NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GitHubConnectionAttempt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GitHubInstallation" (
    "id" TEXT NOT NULL,
    "githubInstallationId" TEXT NOT NULL,
    "githubAccountId" TEXT NOT NULL,
    "githubAccountLogin" TEXT NOT NULL,
    "githubAccountType" TEXT NOT NULL,
    "suspendedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GitHubInstallation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WorkspaceGitHubConnection" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "installationId" TEXT NOT NULL,
    "connectedById" TEXT NOT NULL,
    "authorizationId" TEXT NOT NULL,
    "status" "GitHubConnectionStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedAt" TIMESTAMP(3),
    "connectedAt" TIMESTAMP(3),
    "disconnectedAt" TIMESTAMP(3),
    "lastCheckedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkspaceGitHubConnection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GitHubRepository" (
    "id" TEXT NOT NULL,
    "installationId" TEXT NOT NULL,
    "githubRepositoryId" TEXT NOT NULL,
    "ownerLogin" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "htmlUrl" TEXT NOT NULL,
    "isPrivate" BOOLEAN NOT NULL,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "defaultBranch" TEXT,
    "githubUpdatedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GitHubRepository_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WorkspaceGitHubRepository" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "installationId" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "selectedById" TEXT NOT NULL,
    "status" "GitHubRepositoryMappingStatus" NOT NULL DEFAULT 'ACTIVE',
    "selectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "disconnectedAt" TIMESTAMP(3),
    "lastCheckedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkspaceGitHubRepository_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GitHubIssueReference" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "repositoryMappingId" TEXT NOT NULL,
    "githubIssueId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "htmlUrl" TEXT NOT NULL,
    "authorLogin" TEXT,
    "createdAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GitHubIssueReference_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GitHubPullRequestReference" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "repositoryMappingId" TEXT NOT NULL,
    "githubPullRequestId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "htmlUrl" TEXT NOT NULL,
    "authorLogin" TEXT,
    "isDraft" BOOLEAN NOT NULL DEFAULT false,
    "baseBranch" TEXT,
    "headBranch" TEXT,
    "createdAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "mergedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GitHubPullRequestReference_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GitHubDeploymentReference" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "repositoryMappingId" TEXT NOT NULL,
    "githubDeploymentId" TEXT NOT NULL,
    "environment" TEXT,
    "state" TEXT,
    "ref" TEXT,
    "sha" TEXT,
    "environmentUrl" TEXT,
    "createdAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GitHubDeploymentReference_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GitHubPullRequestLink" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "pullRequestId" TEXT NOT NULL,
    "decisionId" TEXT,
    "taskId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GitHubPullRequestLink_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GitHubWebhookDelivery" (
    "id" TEXT NOT NULL,
    "deliveryId" TEXT NOT NULL,
    "githubInstallationId" TEXT,
    "githubRepositoryId" TEXT,
    "event" TEXT NOT NULL,
    "action" TEXT,
    "payloadDigest" TEXT NOT NULL,
    "status" "GitHubWebhookDeliveryStatus" NOT NULL DEFAULT 'RECEIVED',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "lastError" VARCHAR(1000),

    CONSTRAINT "GitHubWebhookDelivery_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GitHubAuditEvent" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "githubInstallationId" TEXT,
    "githubRepositoryId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GitHubAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GitHubUserAuthorization_userId_key" ON "GitHubUserAuthorization"("userId");
CREATE UNIQUE INDEX "GitHubUserAuthorization_githubUserId_key" ON "GitHubUserAuthorization"("githubUserId");
CREATE UNIQUE INDEX "GitHubUserAuthorization_id_userId_key" ON "GitHubUserAuthorization"("id", "userId");
CREATE INDEX "GitHubUserAuthorization_githubLogin_idx" ON "GitHubUserAuthorization"("githubLogin");

CREATE UNIQUE INDEX "GitHubConnectionAttempt_stateHash_key" ON "GitHubConnectionAttempt"("stateHash");
CREATE INDEX "GitHubConnectionAttempt_workspaceId_userId_expiresAt_idx" ON "GitHubConnectionAttempt"("workspaceId", "userId", "expiresAt");

CREATE UNIQUE INDEX "GitHubInstallation_githubInstallationId_key" ON "GitHubInstallation"("githubInstallationId");
CREATE INDEX "GitHubInstallation_githubAccountId_idx" ON "GitHubInstallation"("githubAccountId");

CREATE UNIQUE INDEX "WorkspaceGitHubConnection_workspaceId_installationId_key" ON "WorkspaceGitHubConnection"("workspaceId", "installationId");
CREATE UNIQUE INDEX "WorkspaceGitHubConnection_id_workspaceId_installationId_key" ON "WorkspaceGitHubConnection"("id", "workspaceId", "installationId");
CREATE INDEX "WorkspaceGitHubConnection_workspaceId_status_idx" ON "WorkspaceGitHubConnection"("workspaceId", "status");

CREATE UNIQUE INDEX "GitHubRepository_githubRepositoryId_key" ON "GitHubRepository"("githubRepositoryId");
CREATE UNIQUE INDEX "GitHubRepository_id_installationId_key" ON "GitHubRepository"("id", "installationId");
CREATE INDEX "GitHubRepository_installationId_fullName_idx" ON "GitHubRepository"("installationId", "fullName");

CREATE UNIQUE INDEX "WorkspaceGitHubRepository_workspaceId_repositoryId_key" ON "WorkspaceGitHubRepository"("workspaceId", "repositoryId");
CREATE UNIQUE INDEX "WorkspaceGitHubRepository_id_workspaceId_key" ON "WorkspaceGitHubRepository"("id", "workspaceId");
CREATE INDEX "WorkspaceGitHubRepository_workspaceId_status_selectedAt_idx" ON "WorkspaceGitHubRepository"("workspaceId", "status", "selectedAt");
CREATE INDEX "WorkspaceGitHubRepository_connectionId_status_idx" ON "WorkspaceGitHubRepository"("connectionId", "status");

CREATE UNIQUE INDEX "GitHubIssueReference_repositoryMappingId_githubIssueId_key" ON "GitHubIssueReference"("repositoryMappingId", "githubIssueId");
CREATE UNIQUE INDEX "GitHubIssueReference_repositoryMappingId_number_key" ON "GitHubIssueReference"("repositoryMappingId", "number");
CREATE INDEX "GitHubIssueReference_workspaceId_updatedAt_idx" ON "GitHubIssueReference"("workspaceId", "updatedAt");

CREATE UNIQUE INDEX "GitHubPullRequestReference_repositoryMappingId_githubPullRequestId_key" ON "GitHubPullRequestReference"("repositoryMappingId", "githubPullRequestId");
CREATE UNIQUE INDEX "GitHubPullRequestReference_repositoryMappingId_number_key" ON "GitHubPullRequestReference"("repositoryMappingId", "number");
CREATE UNIQUE INDEX "GitHubPullRequestReference_id_workspaceId_key" ON "GitHubPullRequestReference"("id", "workspaceId");
CREATE INDEX "GitHubPullRequestReference_workspaceId_updatedAt_idx" ON "GitHubPullRequestReference"("workspaceId", "updatedAt");

CREATE UNIQUE INDEX "GitHubDeploymentReference_repositoryMappingId_githubDeploymentId_key" ON "GitHubDeploymentReference"("repositoryMappingId", "githubDeploymentId");
CREATE INDEX "GitHubDeploymentReference_workspaceId_updatedAt_idx" ON "GitHubDeploymentReference"("workspaceId", "updatedAt");

CREATE UNIQUE INDEX "GitHubPullRequestLink_pullRequestId_decisionId_key" ON "GitHubPullRequestLink"("pullRequestId", "decisionId");
CREATE UNIQUE INDEX "GitHubPullRequestLink_pullRequestId_taskId_key" ON "GitHubPullRequestLink"("pullRequestId", "taskId");
CREATE INDEX "GitHubPullRequestLink_workspaceId_decisionId_idx" ON "GitHubPullRequestLink"("workspaceId", "decisionId");
CREATE INDEX "GitHubPullRequestLink_workspaceId_taskId_idx" ON "GitHubPullRequestLink"("workspaceId", "taskId");

CREATE UNIQUE INDEX "GitHubWebhookDelivery_deliveryId_key" ON "GitHubWebhookDelivery"("deliveryId");
CREATE INDEX "GitHubWebhookDelivery_status_receivedAt_idx" ON "GitHubWebhookDelivery"("status", "receivedAt");
CREATE INDEX "GitHubWebhookDelivery_githubInstallationId_receivedAt_idx" ON "GitHubWebhookDelivery"("githubInstallationId", "receivedAt");
CREATE INDEX "GitHubWebhookDelivery_githubRepositoryId_receivedAt_idx" ON "GitHubWebhookDelivery"("githubRepositoryId", "receivedAt");
CREATE INDEX "GitHubAuditEvent_workspaceId_createdAt_idx" ON "GitHubAuditEvent"("workspaceId", "createdAt");
CREATE INDEX "GitHubAuditEvent_actorId_createdAt_idx" ON "GitHubAuditEvent"("actorId", "createdAt");

ALTER TABLE "GitHubUserAuthorization" ADD CONSTRAINT "GitHubUserAuthorization_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GitHubConnectionAttempt" ADD CONSTRAINT "GitHubConnectionAttempt_userId_workspaceId_fkey"
  FOREIGN KEY ("userId", "workspaceId") REFERENCES "WorkspaceMember"("userId", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkspaceGitHubConnection" ADD CONSTRAINT "WorkspaceGitHubConnection_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkspaceGitHubConnection" ADD CONSTRAINT "WorkspaceGitHubConnection_installationId_fkey"
  FOREIGN KEY ("installationId") REFERENCES "GitHubInstallation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkspaceGitHubConnection" ADD CONSTRAINT "WorkspaceGitHubConnection_connectedById_fkey"
  FOREIGN KEY ("connectedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkspaceGitHubConnection" ADD CONSTRAINT "WorkspaceGitHubConnection_authorizationId_connectedById_fkey"
  FOREIGN KEY ("authorizationId", "connectedById") REFERENCES "GitHubUserAuthorization"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GitHubRepository" ADD CONSTRAINT "GitHubRepository_installationId_fkey"
  FOREIGN KEY ("installationId") REFERENCES "GitHubInstallation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkspaceGitHubRepository" ADD CONSTRAINT "WorkspaceGitHubRepository_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkspaceGitHubRepository" ADD CONSTRAINT "WorkspaceGitHubRepository_connectionId_workspaceId_installationId_fkey"
  FOREIGN KEY ("connectionId", "workspaceId", "installationId") REFERENCES "WorkspaceGitHubConnection"("id", "workspaceId", "installationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkspaceGitHubRepository" ADD CONSTRAINT "WorkspaceGitHubRepository_repositoryId_installationId_fkey"
  FOREIGN KEY ("repositoryId", "installationId") REFERENCES "GitHubRepository"("id", "installationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WorkspaceGitHubRepository" ADD CONSTRAINT "WorkspaceGitHubRepository_selectedById_fkey"
  FOREIGN KEY ("selectedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GitHubIssueReference" ADD CONSTRAINT "GitHubIssueReference_repositoryMappingId_workspaceId_fkey"
  FOREIGN KEY ("repositoryMappingId", "workspaceId") REFERENCES "WorkspaceGitHubRepository"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GitHubPullRequestReference" ADD CONSTRAINT "GitHubPullRequestReference_repositoryMappingId_workspaceId_fkey"
  FOREIGN KEY ("repositoryMappingId", "workspaceId") REFERENCES "WorkspaceGitHubRepository"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GitHubDeploymentReference" ADD CONSTRAINT "GitHubDeploymentReference_repositoryMappingId_workspaceId_fkey"
  FOREIGN KEY ("repositoryMappingId", "workspaceId") REFERENCES "WorkspaceGitHubRepository"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GitHubPullRequestLink" ADD CONSTRAINT "GitHubPullRequestLink_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GitHubPullRequestLink" ADD CONSTRAINT "GitHubPullRequestLink_pullRequestId_workspaceId_fkey"
  FOREIGN KEY ("pullRequestId", "workspaceId") REFERENCES "GitHubPullRequestReference"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GitHubPullRequestLink" ADD CONSTRAINT "GitHubPullRequestLink_decisionId_workspaceId_fkey"
  FOREIGN KEY ("decisionId", "workspaceId") REFERENCES "Decision"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GitHubPullRequestLink" ADD CONSTRAINT "GitHubPullRequestLink_taskId_workspaceId_fkey"
  FOREIGN KEY ("taskId", "workspaceId") REFERENCES "Task"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GitHubPullRequestLink" ADD CONSTRAINT "GitHubPullRequestLink_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GitHubAuditEvent" ADD CONSTRAINT "GitHubAuditEvent_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GitHubAuditEvent" ADD CONSTRAINT "GitHubAuditEvent_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "WorkspaceGitHubConnection" ADD CONSTRAINT "WorkspaceGitHubConnection_connected_state_check" CHECK (
  "status" <> 'CONNECTED' OR ("verifiedAt" IS NOT NULL AND "connectedAt" IS NOT NULL)
);
ALTER TABLE "WorkspaceGitHubConnection" ADD CONSTRAINT "WorkspaceGitHubConnection_disconnected_state_check" CHECK (
  "status" <> 'DISCONNECTED' OR "disconnectedAt" IS NOT NULL
);
ALTER TABLE "WorkspaceGitHubRepository" ADD CONSTRAINT "WorkspaceGitHubRepository_disconnected_state_check" CHECK (
  "status" <> 'DISCONNECTED' OR "disconnectedAt" IS NOT NULL
);
ALTER TABLE "GitHubPullRequestLink" ADD CONSTRAINT "GitHubPullRequestLink_single_target_check" CHECK (
  ("decisionId" IS NOT NULL AND "taskId" IS NULL)
  OR ("decisionId" IS NULL AND "taskId" IS NOT NULL)
);
