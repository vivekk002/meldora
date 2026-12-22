import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { decisionContext, decisionError } from "@/lib/decision-api";
import { lockProjectPermission } from "@/lib/project-authorization";
import { projectWorkScope } from "@/lib/active-project";
import { notifyWorkspace } from "@/lib/app-notifications";
import { readBoundedJson } from "@/lib/bounded-json";
import { CHAT_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

type Context = { params: Promise<{ id: string }> };
const select = { id: true, content: true, createdAt: true, authorId: true, author: { select: { name: true } } };
const missing = () => NextResponse.json({ error: "Document unavailable." }, { status: 404 });

export async function GET(request: Request, context: Context) {
  try {
    const { userId, projectId, workspaceId } = await decisionContext();
    const { id } = await context.params;
    const page = Number(new URL(request.url).searchParams.get("page") || 0);
    if (!Number.isSafeInteger(page) || page < 0 || page > 10000) return NextResponse.json({ error: "Invalid page." }, { status: 400 });
    const document = await prisma.document.findFirst({
      where: { id, workspaceId, ...projectWorkScope(userId, projectId, "view_work") },
      select: { comments: { select, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: page * 20, take: 21 } },
    });
    if (!document) return missing();
    return NextResponse.json({ items: document.comments.slice(0, 20), more: document.comments.length > 20 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return decisionError(error); }
}

async function mutate(request: Request, context: Context, remove: boolean) {
  try {
    const { userId, projectId, workspaceId } = await decisionContext();
    const { id } = await context.params;
    const body = await readBoundedJson(request, CHAT_JSON_BODY_MAX_BYTES);
    if ("error" in body && body.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
    const input = ("value" in body ? body.value : null) as { commentId?: unknown; content?: unknown } | null;
    const parsed = z.string().trim().min(1).max(remove ? 128 : 4000).safeParse(remove ? input?.commentId : input?.content);
    if (!parsed.success) return NextResponse.json({ error: "Invalid comment." }, { status: 400 });
    const result = await prisma.$transaction(async tx => {
      await lockProjectPermission(tx, userId, workspaceId, projectId, "manage_documents");
      const doc = await tx.document.findFirst({ where: { id, workspaceId, projectId }, select: { authorId: true } });
      if (!doc) return null;
      if (remove) {
        const deleted = await tx.comment.deleteMany({ where: { id: parsed.data, authorId: userId, documentId: id } });
        return deleted.count ? { ok: true } : null;
      }
      const comment = await tx.comment.create({ data: { documentId: id, authorId: userId, content: parsed.data }, select });
      await tx.activity.create({ data: { workspaceId, userId, documentId: id, type: "COMMENT_ADDED", metadata: "{}" } });
      await notifyWorkspace(tx, { workspaceId, actorId: userId, recipientId: doc.authorId, type: "DOCUMENT_COMMENT", documentId: id });
      return comment;
    });
    return result ? NextResponse.json(result, { status: remove ? 200 : 201 }) : missing();
  } catch (error) { return decisionError(error); }
}

export const POST = (request: Request, context: Context) => mutate(request, context, false);
export const DELETE = (request: Request, context: Context) => mutate(request, context, true);
