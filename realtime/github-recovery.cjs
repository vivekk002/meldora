/* eslint-disable @typescript-eslint/no-require-imports -- This worker is loaded by the CommonJS custom server. */
const { createSign } = require("node:crypto");

const intervalMs = 15 * 60 * 1000;
const horizonMs = 7 * 24 * 60 * 60 * 1000;

function appJwt() {
  const id = process.env.GITHUB_APP_ID;
  const key = process.env.GITHUB_APP_PRIVATE_KEY_BASE64;
  if (!id || !/^\d+$/.test(id) || !key) throw new Error("GitHub App ID or private key is not configured");
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({ iat: now - 30, exp: now + 480, iss: id })}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  return `${unsigned}.${signer.sign(Buffer.from(key, "base64")).toString("base64url")}`;
}

async function github(path, token, init = {}) {
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("Invalid GitHub path");
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2026-03-10", ...(init.body ? { "Content-Type": "application/json" } : {}) },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GitHub API returned ${response.status}`);
  return response;
}

async function retryDeliveries(prisma, jwt) {
  let cursor = null;
  const seen = new Set();
  const cutoff = Date.now() - horizonMs;
  let page = 0;
  do {
    page++;
    const query = new URLSearchParams({ per_page: "100" });
    if (cursor) query.set("cursor", cursor);
    const response = await github(`/app/hook/deliveries?${query}`, jwt);
    const deliveries = await response.json();
    if (!Array.isArray(deliveries)) throw new Error("Unexpected GitHub delivery response");
    for (const delivery of deliveries) {
      const guid = delivery.guid;
      if (typeof guid !== "string" || !/^[a-f0-9-]{36}$/i.test(guid) || seen.has(guid)) continue;
      seen.add(guid);
      const deliveredAt = Date.parse(delivery.delivered_at);
      if (!Number.isFinite(deliveredAt) || deliveredAt < cutoff || (delivery.status_code >= 200 && delivery.status_code < 400)) continue;
      if (!Number.isSafeInteger(delivery.id) || delivery.id < 1) continue;
      const alreadyProcessed = await prisma.gitHubWebhookDelivery.findUnique({ where: { deliveryId: guid }, select: { deliveryId: true } });
      if (alreadyProcessed) continue;
      // Claim with a future retry time before making the external request, so
      // concurrent workers do not repeatedly redeliver the same GUID.
      const now = new Date();
      await prisma.$executeRaw`INSERT INTO "GitHubWebhookRecovery" ("deliveryGuid", "deliveryId", "nextAttemptAt", "updatedAt") VALUES (${guid}, ${String(delivery.id)}, ${now}, ${now}) ON CONFLICT ("deliveryGuid") DO NOTHING`;
      const claimed = await prisma.$queryRaw`UPDATE "GitHubWebhookRecovery" SET "attempts" = "attempts" + 1, "deliveryId" = ${String(delivery.id)}, "lastAttemptAt" = ${now}, "nextAttemptAt" = ${new Date(now.getTime() + 60 * 60 * 1000)}, "updatedAt" = ${now} WHERE "deliveryGuid" = ${guid} AND "attempts" < 6 AND "nextAttemptAt" <= ${now} RETURNING "attempts"`;
      if (!claimed.length) continue;
      try {
        await github(`/app/hook/deliveries/${delivery.id}/attempts`, jwt, { method: "POST" });
        await prisma.$executeRaw`UPDATE "GitHubWebhookRecovery" SET "lastError" = NULL, "updatedAt" = ${new Date()} WHERE "deliveryGuid" = ${guid}`;
      } catch (error) {
        const message = error instanceof Error ? error.message.slice(0, 500) : "Redelivery request failed";
        await prisma.$executeRaw`UPDATE "GitHubWebhookRecovery" SET "lastError" = ${message}, "updatedAt" = ${new Date()} WHERE "deliveryGuid" = ${guid}`;
      }
    }
    const next = response.headers.get("link")?.match(/<([^>]+)>;\s*rel="next"/);
    cursor = next ? new URL(next[1]).searchParams.get("cursor") : null;
    if (deliveries.length && deliveries.every((item) => Date.parse(item.delivered_at) < cutoff)) cursor = null;
  } while (cursor && page < 20);
  if (cursor) console.warn("GitHub webhook recovery reached its 20-page scan limit; older deliveries need manual review.");
}

async function reconcileAccess(prisma, jwt) {
  const installations = await prisma.gitHubInstallation.findMany({ where: { connections: { some: { status: "CONNECTED" } } }, select: { id: true, githubInstallationId: true } });
  for (const installation of installations) {
    try {
      const checkStartedAt = new Date();
      const details = await (await github(`/app/installations/${installation.githubInstallationId}`, jwt)).json();
      if (details.suspended_at) {
        await prisma.$transaction([
          prisma.gitHubInstallation.update({ where: { id: installation.id }, data: { suspendedAt: new Date(details.suspended_at), lastSyncedAt: new Date() } }),
          prisma.workspaceGitHubConnection.updateMany({ where: { installationId: installation.id, status: "CONNECTED" }, data: { status: "ACCESS_LOST" } }),
        ]);
        continue;
      }
      const tokenResponse = await github(`/app/installations/${installation.githubInstallationId}/access_tokens`, jwt, { method: "POST", body: "{}" });
      const { token } = await tokenResponse.json();
      if (typeof token !== "string") throw new Error("Installation token unavailable");
      const ids = new Set();
      const repositories = new Map();
      let complete = false;
      for (let page = 1; page <= 20; page++) {
        const data = await (await github(`/installation/repositories?per_page=100&page=${page}`, token)).json();
        if (!Array.isArray(data.repositories)) throw new Error("Unexpected repository response");
        for (const repository of data.repositories) {
          if (Number.isSafeInteger(repository.id)) {
            ids.add(String(repository.id));
            repositories.set(String(repository.id), repository);
          }
        }
        if (data.repositories.length < 100) { complete = true; break; }
      }
      if (!complete) throw new Error("Repository list exceeds reconciliation limit");
      const mappings = await prisma.workspaceGitHubRepository.findMany({ where: { installationId: installation.id, status: "ACTIVE" }, select: { id: true, repository: { select: { githubRepositoryId: true } } } });
      const missing = mappings.filter((mapping) => !ids.has(mapping.repository.githubRepositoryId)).map((mapping) => mapping.id);
      if (missing.length) await prisma.workspaceGitHubRepository.updateMany({ where: { id: { in: missing }, status: "ACTIVE", installationId: installation.id, updatedAt: { lte: checkStartedAt } }, data: { status: "ACCESS_LOST", lastCheckedAt: new Date() } });
      const references = await prisma.gitHubPullRequestReference.findMany({ where: { repositoryMapping: { installationId: installation.id, status: "ACTIVE", connection: { status: "CONNECTED" } } }, select: { id: true, number: true, githubPullRequestId: true, repositoryMapping: { select: { repository: { select: { githubRepositoryId: true } } } } } });
      for (const reference of references) {
        const repository = repositories.get(reference.repositoryMapping.repository.githubRepositoryId);
        if (!repository || typeof repository.name !== "string" || typeof repository.owner?.login !== "string") continue;
        try {
          const pull = await (await github(`/repos/${encodeURIComponent(repository.owner.login)}/${encodeURIComponent(repository.name)}/pulls/${reference.number}`, token)).json();
          const updated = new Date(pull.updated_at);
          if (String(pull.id) !== reference.githubPullRequestId || Number.isNaN(updated.getTime()) || typeof pull.title !== "string" || typeof pull.state !== "string" || typeof pull.html_url !== "string") continue;
          const dateOrNull = (value) => typeof value === "string" && !Number.isNaN(Date.parse(value)) ? new Date(value) : null;
          await prisma.gitHubPullRequestReference.updateMany({ where: { id: reference.id, repositoryMapping: { status: "ACTIVE", connection: { status: "CONNECTED" } }, OR: [{ updatedAt: null }, { updatedAt: { lt: updated } }] }, data: { title: pull.title, state: pull.state, htmlUrl: pull.html_url, isDraft: Boolean(pull.draft), updatedAt: updated, closedAt: dateOrNull(pull.closed_at), mergedAt: dateOrNull(pull.merged_at), lastSyncedAt: new Date() } });
        } catch (error) {
          console.error(`GitHub pull request reconciliation failed: ${error instanceof Error ? error.message : "unknown error"}`);
        }
      }
      await prisma.gitHubInstallation.update({ where: { id: installation.id }, data: { lastSyncedAt: new Date() } });
    } catch (error) {
      console.error(`GitHub access reconciliation failed for an installation: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }
}

function startGitHubRecovery(prisma) {
  if (!process.env.GITHUB_APP_ID || !process.env.GITHUB_APP_PRIVATE_KEY_BASE64 || !process.env.GITHUB_WEBHOOK_SECRET) {
    console.warn("GitHub webhook recovery is disabled: configure the GitHub App ID, private key and webhook secret.");
    return { close: async () => {} };
  }
  let stopped = false;
  let running = null;
  const run = () => {
    if (stopped || running) return;
    running = (async () => {
      const jwt = appJwt();
      try { await retryDeliveries(prisma, jwt); } catch (error) { console.error("GitHub webhook recovery failed:", error instanceof Error ? error.message : "unknown error"); }
      if (!stopped) await reconcileAccess(prisma, jwt);
    })().catch((error) => console.error("GitHub recovery failed:", error instanceof Error ? error.message : "unknown error")).finally(() => { running = null; });
  };
  const timer = setInterval(run, intervalMs);
  timer.unref();
  run();
  return { close: async () => { stopped = true; clearInterval(timer); if (running) await running; } };
}

module.exports = { startGitHubRecovery };
