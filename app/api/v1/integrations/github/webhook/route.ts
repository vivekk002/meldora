import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
const MAX_BODY = 1024 * 1024;
type WebhookPayload = {
  action?: unknown;
  installation?: { id?: unknown };
  repository?: { id?: unknown };
  repositories_removed?: { id?: unknown }[];
  pull_request?: { id?: unknown; updated_at: string; title?: unknown; state?: unknown; html_url?: unknown; draft?: unknown; closed_at?: unknown; merged_at?: unknown };
};

async function readBody(request: Request) {
  if (!request.body) return Buffer.alloc(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BODY) { await reader.cancel(); throw new Error("Payload too large"); }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
const id = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? String(value) : null;

export async function POST(request: Request) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook is not configured" }, { status: 503 });
  const signature = request.headers.get("x-hub-signature-256") || "";
  const delivery = request.headers.get("x-github-delivery") || "";
  const event = request.headers.get("x-github-event") || "";
  if (!/^sha256=[a-f0-9]{64}$/.test(signature) || !/^[a-f0-9-]{36}$/i.test(delivery) || !/^[a-z_]{1,64}$/.test(event)) return NextResponse.json({ error: "Invalid delivery" }, { status: 400 });
  let raw: Buffer;
  try { raw = await readBody(request); } catch { return NextResponse.json({ error: "Payload too large" }, { status: 413 }); }
  const expected = createHmac("sha256", secret).update(raw).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"))) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  let payload: WebhookPayload;
  try { payload = JSON.parse(raw.toString("utf8")); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const installationId = id(payload?.installation?.id);
  const repositoryId = id(payload?.repository?.id);
  const action = typeof payload?.action === "string" ? payload.action.slice(0, 100) : null;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.gitHubWebhookDelivery.create({ data: { deliveryId: delivery, event, action, payloadDigest: createHash("sha256").update(raw).digest("hex"), githubInstallationId: installationId, githubRepositoryId: repositoryId, status: "PROCESSED", processedAt: new Date(), attemptCount: 1 } });
      if (!installationId) return;
      const installation = await tx.gitHubInstallation.findUnique({ where: { githubInstallationId: installationId } });
      if (!installation) return;
      if (event === "installation" && (action === "deleted" || action === "suspend")) {
        await tx.gitHubInstallation.update({ where: { id: installation.id }, data: { suspendedAt: new Date() } });
        await tx.workspaceGitHubConnection.updateMany({ where: { installationId: installation.id, status: "CONNECTED" }, data: { status: "ACCESS_LOST" } });
      }
      if (event === "installation_repositories" && Array.isArray(payload.repositories_removed)) {
        const removed = payload.repositories_removed.map((repo: { id?: unknown }) => id(repo.id)).filter((value: string | null): value is string => Boolean(value));
        if (removed.length) await tx.workspaceGitHubRepository.updateMany({ where: { installationId: installation.id, status: "ACTIVE", repository: { githubRepositoryId: { in: removed } } }, data: { status: "ACCESS_LOST" } });
      }
      if (event === "pull_request" && repositoryId && payload.pull_request) {
        const pull = payload.pull_request;
        const pullId = id(pull.id);
        const updatedAt = new Date(pull.updated_at);
        if (!pullId || Number.isNaN(updatedAt.getTime()) || typeof pull.title !== "string" || typeof pull.state !== "string" || typeof pull.html_url !== "string") return;
        const nullableDate = (value: unknown) => typeof value === "string" && !Number.isNaN(Date.parse(value)) ? new Date(value) : null;
        await tx.gitHubPullRequestReference.updateMany({ where: { githubPullRequestId: pullId, repositoryMapping: { installationId: installation.id, status: "ACTIVE", repository: { githubRepositoryId: repositoryId }, connection: { status: "CONNECTED" } }, OR: [{ updatedAt: null }, { updatedAt: { lt: updatedAt } }] }, data: { title: pull.title, state: pull.state, htmlUrl: pull.html_url, isDraft: Boolean(pull.draft), updatedAt, closedAt: nullableDate(pull.closed_at), mergedAt: nullableDate(pull.merged_at), lastSyncedAt: new Date() } });
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.gitHubWebhookDelivery.findUnique({ where: { deliveryId: delivery }, select: { payloadDigest: true, event: true } });
      if (existing?.payloadDigest === createHash("sha256").update(raw).digest("hex") && existing.event === event) return NextResponse.json({ ok: true });
      return NextResponse.json({ error: "Conflicting delivery" }, { status: 409 });
    }
    return NextResponse.json({ error: "Delivery processing failed" }, { status: 500 });
  }
}
