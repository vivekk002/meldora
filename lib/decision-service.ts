import "server-only";
import { reviewWindow } from "@/lib/decision-reviews";
import { searchProjectWork } from "@/lib/project-search";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { lockProjectPermission } from "@/lib/project-authorization";
import { projectWorkScope } from "@/lib/active-project";
import type { CreateDecisionInput, UpdateDecisionInput } from "@/lib/decision-validation";
import { notifyWorkspace } from "@/lib/app-notifications";

type Tx = Prisma.TransactionClient;
export class DecisionError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const detail = {
  owner: { select: { id: true, name: true } },
  creator: { select: { id: true, name: true } },
  participants: { include: { user: { select: { id: true, name: true } } } },
  links: { include: { task: { select: { id: true, title: true, status: true } }, document: { select: { id: true, title: true } } } },
  replacement: { select: { replacementId: true } },
} satisfies Prisma.DecisionInclude;

async function assertMembers(tx: Tx, workspaceId: string, projectId: string, ids: string[]) {
  const unique = [...new Set(ids)].sort();
  if (!unique.length) return;
  const rows = await tx.$queryRaw<{ userId: string }[]>`SELECT wm."userId" FROM "WorkspaceMember" wm WHERE wm."workspaceId" = ${workspaceId} AND wm."userId" IN (${Prisma.join(unique)}) AND (wm."role" = 'ADMIN' OR EXISTS (SELECT 1 FROM "ProjectMember" pm JOIN "ProjectRole" pr ON pr."id" = pm."roleId" AND pr."projectId" = pm."projectId" AND pr."workspaceId" = pm."workspaceId" WHERE pm."projectId" = ${projectId} AND pm."workspaceId" = wm."workspaceId" AND pm."userId" = wm."userId" AND 'view_work' = ANY(pr."permissions"))) ORDER BY wm."userId" FOR KEY SHARE OF wm`;
  if (rows.length !== unique.length) throw new DecisionError("Owner and participants must have access to the project");
}

async function replaceLinks(tx: Tx, decisionId: string, workspaceId: string, projectId: string, actorId: string, links: NonNullable<CreateDecisionInput["links"]>) {
  for (const link of links) {
    const target = link.type === "EXPLAINS_TASK"
      ? await tx.task.findFirst({ where: { id: link.targetId, workspaceId, projectId }, select: { id: true } })
      : await tx.document.findFirst({ where: { id: link.targetId, workspaceId, projectId }, select: { id: true } });
    if (!target) throw new DecisionError("Linked resource not found", 404);
  }
  const existing = await tx.decisionLink.findMany({ where: { decisionId, workspaceId }, select: { id: true, type: true, taskId: true, documentId: true } });
  const key = (type: string, targetId: string) => `${type}:${targetId}`;
  const requested = new Set(links.map((link) => key(link.type, link.targetId)));
  const previous = new Set(existing.map((link) => key(link.type, (link.taskId ?? link.documentId)!)));
  const removed = existing.filter((link) => !requested.has(key(link.type, (link.taskId ?? link.documentId)!))).map((link) => link.id);
  if (removed.length) await tx.decisionLink.deleteMany({ where: { id: { in: removed }, decisionId, workspaceId } });
  const added = links.filter((link) => !previous.has(key(link.type, link.targetId)));
  if (added.length) await tx.decisionLink.createMany({ data: added.map((link) => ({ decisionId, workspaceId, createdById: actorId, type: link.type, taskId: link.type === "EXPLAINS_TASK" ? link.targetId : null, documentId: link.type === "DOCUMENTED_IN" ? link.targetId : null })) });
  const documentIds = added.filter((link) => link.type === "DOCUMENTED_IN").map((link) => link.targetId);
  if (documentIds.length) {
    const documents = await tx.document.findMany({ where: { id: { in: documentIds }, workspaceId }, select: { id: true, authorId: true } });
    for (const document of documents) await notifyWorkspace(tx, { workspaceId, actorId, type: "DOCUMENT_LINKED", documentId: document.id, decisionId, recipientId: document.authorId });
  }
}

async function snapshot(tx: Tx, decisionId: string, actorId: string, action: string) {
  const record = await tx.decision.findUniqueOrThrow({ where: { id: decisionId }, include: detail });
  await tx.decisionRevision.create({ data: { decisionId, actorId, action, snapshot: JSON.parse(JSON.stringify(record)) as Prisma.InputJsonValue } });
  return record;
}

/** Link a document without overwriting concurrent decision edits. */
export async function changeDecisionDocument(userId: string, workspaceId: string, projectId: string, decisionId: string, documentId: string, remove: boolean) {
  return prisma.$transaction(async (tx) => {
    await lockProjectPermission(tx, userId, workspaceId, projectId, "manage_decisions");
    const rows = await tx.$queryRaw<{ id: string; status: string }[]>`SELECT "id", "status"::text FROM "Decision" WHERE "id" = ${decisionId} AND "workspaceId" = ${workspaceId} AND "projectId" = ${projectId} FOR UPDATE`;
    if (!rows.length) throw new DecisionError("Decision not found", 404);
    if (rows[0].status === "SUPERSEDED") throw new DecisionError("Superseded decisions cannot be edited", 409);
    const document = await tx.document.findFirst({ where: { id: documentId, workspaceId, projectId }, select: { id: true, authorId: true } });
    if (!document) throw new DecisionError("Document not found", 404);
    const where = { decisionId, workspaceId, documentId, type: "DOCUMENTED_IN" as const };
    const existing = await tx.decisionLink.findFirst({ where, select: { id: true } });
    if (remove && existing) await tx.decisionLink.delete({ where: { id: existing.id } });
    if (!remove && !existing) await tx.decisionLink.create({ data: { ...where, createdById: userId } });
    if (!remove && !existing) await notifyWorkspace(tx, { workspaceId, actorId: userId, type: "DOCUMENT_LINKED", documentId, decisionId, recipientId: document.authorId });
    if ((!remove && !existing) || (remove && existing)) {
      await tx.decision.update({ where: { id: decisionId }, data: { version: { increment: 1 } } });
      await snapshot(tx, decisionId, userId, "UPDATED");
    }
  });
}

function fields(input: CreateDecisionInput) {
  return {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.context !== undefined ? { context: input.context } : {}),
    ...(input.question !== undefined ? { question: input.question } : {}),
    ...(input.alternatives !== undefined ? { alternatives: input.alternatives } : {}),
    ...(input.outcome !== undefined ? { outcome: input.outcome } : {}),
    ...(input.rationale !== undefined ? { rationale: input.rationale } : {}),
    ...(input.ownerId !== undefined ? { ownerId: input.ownerId } : {}),
    ...(input.effectiveDate !== undefined ? { effectiveDate: input.effectiveDate ? new Date(`${input.effectiveDate}T00:00:00.000Z`) : null } : {}),
    ...(input.reviewDate !== undefined ? { reviewDate: input.reviewDate ? new Date(`${input.reviewDate}T00:00:00.000Z`) : null } : {}),
  };
}

export async function listDecisions(userId: string, workspaceId: string, projectId: string, page = 0, query = "", reviews = false) {
  if (reviews) {
    return prisma.decision.findMany({
      where: { workspaceId, ...projectWorkScope(userId, projectId, "view_work"), status: "DECIDED", ownerId: userId, reviewDate: { lte: reviewWindow().end } },
      include: detail, orderBy: [{ reviewDate: "asc" }, { id: "asc" }], skip: page * 100, take: 100,
    });
  }
  if (query) {
    const hits = await searchProjectWork({ userId, workspaceId, projectId, query, mode: "decisions", skip: page * 100, take: 100 });
    const decisions = await prisma.decision.findMany({
      where: { workspaceId, ...projectWorkScope(userId, projectId, "view_work"), id: { in: hits.map(hit => hit.id) } },
      include: detail,
    });
    const byId = new Map(decisions.map(d => [d.id, d]));
    return hits.flatMap(hit => byId.get(hit.id) ?? []);
  }
  return prisma.decision.findMany({ where: { workspaceId, ...projectWorkScope(userId, projectId, "view_work") }, include: detail, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], skip: page * 100, take: 100 });
}

export async function exportDecisionBatch(userId: string, workspaceId: string, projectId: string, after?: string) {
  return prisma.decision.findMany({
    where: { workspaceId, ...projectWorkScope(userId, projectId, "view_work"), ...(after && { id: { gt: after } }) },
    include: detail, orderBy: { id: "asc" }, take: 50,
  });
}

export async function getDecision(userId: string, workspaceId: string, projectId: string, id: string) {
  return prisma.decision.findFirst({ where: { id, workspaceId, ...projectWorkScope(userId, projectId, "view_work") }, include: { ...detail, revisions: { select: { id: true, action: true, actorId: true, actor: { select: { name: true } }, createdAt: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 } } });
}

export async function deleteDecisionDraft(userId: string, workspaceId: string, projectId: string, id: string, version: number) {
  return prisma.$transaction(async tx => {
    await lockProjectPermission(tx, userId, workspaceId, projectId, "manage_decisions");
    const deleted = await tx.decision.deleteMany({
      where: { id, workspaceId, projectId, creatorId: userId, version, status: "DRAFT" },
    });
    if (!deleted.count) throw new DecisionError("Draft changed or unavailable. Reload before trying again.", 409);
  });
}

export async function createDecision(userId: string, workspaceId: string, projectId: string, input: CreateDecisionInput) {
  if (!input.title?.trim()) throw new DecisionError("Give your draft a title before saving.");
  return prisma.$transaction(async (tx) => {
    await lockProjectPermission(tx, userId, workspaceId, projectId, "manage_decisions");
    await assertMembers(tx, workspaceId, projectId, [ ...(input.ownerId ? [input.ownerId] : []), ...(input.participantIds ?? []) ]);
    const record = await tx.decision.create({ data: { ...fields(input), workspaceId, projectId, creatorId: userId } });
    if (input.participantIds?.length) await tx.decisionParticipant.createMany({ data: input.participantIds.map((participantId) => ({ decisionId: record.id, userId: participantId })) });
    if (input.links) await replaceLinks(tx, record.id, workspaceId, projectId, userId, input.links);
    // The first status transition announces the decision. Saving a draft stays quiet.
    return snapshot(tx, record.id, userId, "CREATED");
  });
}

export async function importDecisions(userId: string, workspaceId: string, projectId: string, drafts: CreateDecisionInput[]) {
  return prisma.$transaction(async tx => {
    await lockProjectPermission(tx, userId, workspaceId, projectId, "manage_decisions");
    const records = [];
    for (const draft of drafts) {
      const record = await tx.decision.create({ data: { ...fields(draft), ownerId: userId, creatorId: userId, workspaceId, projectId } });
      records.push(await snapshot(tx, record.id, userId, "CREATED"));
    }
    return records[0];
  }, { timeout: 15000 });
}

export async function updateDecision(userId: string, workspaceId: string, projectId: string, id: string, input: UpdateDecisionInput) {
  return prisma.$transaction(async (tx) => {
    await lockProjectPermission(tx, userId, workspaceId, projectId, "manage_decisions");
    // Serialize graph transitions so simultaneous supersession cannot create cycles.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${workspaceId}))::text AS "locked"`;
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Decision" WHERE "id" = ${id} AND "workspaceId" = ${workspaceId} AND "projectId" = ${projectId} FOR UPDATE`;
    if (!locked.length) throw new DecisionError("Decision not found", 404);
    const existing = await tx.decision.findUniqueOrThrow({ where: { id } });
    if (existing.version !== input.expectedVersion) throw new DecisionError("Decision changed; reload and try again", 409);
    if (input.reviewed) {
      if (existing.status !== "DECIDED" || !existing.reviewDate || existing.ownerId !== userId) {
        throw new DecisionError("Only the owner can complete this scheduled review.", 403);
      }
      if (Object.keys(input).some(field => !["reviewed", "expectedVersion"].includes(field))) {
        throw new DecisionError("Save changes before completing the review.");
      }
      await tx.decision.update({ where: { id }, data: { reviewDate: null, version: { increment: 1 } } });
      return snapshot(tx, id, userId, "REVIEWED");
    }
    const status = input.status ?? existing.status;
    if (existing.status === "SUPERSEDED") throw new DecisionError("Superseded decisions cannot be edited", 409);
    if (existing.status === "DECIDED" && status === "DRAFT") throw new DecisionError("Decided decisions cannot be returned to draft", 409);
    if (existing.status === "DRAFT" && status === "SUPERSEDED") throw new DecisionError("A draft cannot be superseded", 409);
    if (input.replacementId && status !== "SUPERSEDED") throw new DecisionError("Replacement is only valid when superseding");
    const next = { ...existing, ...fields(input) };
    if (status === "DRAFT" && !next.title.trim()) throw new DecisionError("Give your draft a title before saving.");
    if (status !== "DRAFT" && (!next.title?.trim() || !next.question?.trim() || !next.outcome?.trim() || !next.rationale?.trim() || !next.ownerId)) throw new DecisionError("Title, question, decision, rationale and owner are required");
    await assertMembers(tx, workspaceId, projectId, [...(input.ownerId ? [input.ownerId] : []), ...(input.participantIds ?? []), ...(status !== "DRAFT" && next.ownerId ? [next.ownerId] : [])]);
    if (status === "SUPERSEDED") {
      if (!input.replacementId || input.replacementId === id) throw new DecisionError("A different replacement decision is required");
      const replacement = await tx.decision.findFirst({ where: { id: input.replacementId, workspaceId, projectId, status: "DECIDED" }, select: { id: true } });
      if (!replacement) throw new DecisionError("Replacement must be a decided decision in this workspace");
      await tx.decisionReplacement.create({ data: { decisionId: id, replacementId: replacement.id, workspaceId } });
    }
    await tx.decision.update({ where: { id }, data: { ...fields(input), status, version: { increment: 1 }, ...(existing.status === "DRAFT" && status === "DECIDED" ? { decidedAt: new Date() } : {}) } });
    if (input.participantIds) {
      await tx.decisionParticipant.deleteMany({ where: { decisionId: id } });
      if (input.participantIds.length) await tx.decisionParticipant.createMany({ data: input.participantIds.map((participantId) => ({ decisionId: id, userId: participantId })) });
    }
    if (input.links) await replaceLinks(tx, id, workspaceId, projectId, userId, input.links);
    if (status !== existing.status) await notifyWorkspace(tx, { workspaceId, actorId: userId, type: "DECISION_STATUS", decisionId: id });
    return snapshot(tx, id, userId, status !== existing.status ? `STATUS_${status}` : "UPDATED");
  });
}
