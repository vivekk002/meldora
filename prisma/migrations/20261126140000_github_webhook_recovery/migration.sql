CREATE TABLE "GitHubWebhookRecovery" (
  "deliveryGuid" TEXT NOT NULL,
  "deliveryId" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastAttemptAt" TIMESTAMP(3),
  "lastError" VARCHAR(500),
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GitHubWebhookRecovery_pkey" PRIMARY KEY ("deliveryGuid")
);
CREATE INDEX "GitHubWebhookRecovery_nextAttemptAt_idx" ON "GitHubWebhookRecovery"("nextAttemptAt");
