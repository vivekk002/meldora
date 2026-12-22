import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { lockProjectPermission } from "@/lib/project-authorization";
import { notifyWorkspace } from "@/lib/app-notifications";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  const project = await getActiveProject(session.user.id, membership.workspaceId);
  if (!project) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  const { id } = await params;
  const task = await prisma.task.findFirst({ where: { id, workspaceId: membership.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") }, select: { id: true } });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  const links = await prisma.documentTaskLink.findMany({ where: { taskId: id, workspaceId: membership.workspaceId, document: { is: { workspaceId: membership.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") } } }, select: { document: { select: { id: true, title: true } } }, orderBy: [{ createdAt: "desc" }, { documentId: "asc" }] });
  return NextResponse.json(links.map((link) => link.document));
}

async function change(request: Request, { params }: Params, remove: boolean) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const project = await getActiveProject(session.user.id, membership.workspaceId);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const { id } = await params;
  const input = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in input && input.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  const body = ("value" in input ? input.value : null) as { documentId?: unknown } | null;
  if (typeof body?.documentId !== "string" || !body.documentId || body.documentId.length > 128) return NextResponse.json({ error: "Invalid document" }, { status: 400 });
  const documentId = body.documentId;
  try {
    const ok = await prisma.$transaction(async (tx) => {
      await lockProjectPermission(tx, session.user.id, membership.workspaceId, project.id, "manage_tasks");
      const [task, document] = await Promise.all([
        tx.task.findFirst({ where: { id, workspaceId: membership.workspaceId, projectId: project.id }, select: { id: true, creatorId: true } }),
        tx.document.findFirst({ where: { id: documentId, workspaceId: membership.workspaceId, projectId: project.id }, select: { id: true, authorId: true } }),
      ]);
      if (!task || !document) return false;
      if (remove) await tx.$executeRaw`DELETE FROM "DocumentTaskLink" WHERE "taskId" = ${id} AND "documentId" = ${body.documentId} AND "workspaceId" = ${membership.workspaceId}`;
      else {
        const inserted = await tx.$executeRaw`INSERT INTO "DocumentTaskLink" ("taskId", "documentId", "workspaceId") VALUES (${id}, ${body.documentId}, ${membership.workspaceId}) ON CONFLICT ("documentId", "taskId") DO NOTHING`;
        if (inserted) for (const recipientId of new Set([task.creatorId, document.authorId])) await notifyWorkspace(tx, { workspaceId: membership.workspaceId, actorId: session.user.id, type: "DOCUMENT_LINKED", taskId: id, documentId: document.id, recipientId });
      }
      return true;
    });
    return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Task or document not found" }, { status: 404 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Write access required" }, { status: 403 });
    return NextResponse.json({ error: "Could not update document link" }, { status: 500 });
  }
}

export async function POST(request: Request, params: Params) { return change(request, params, false); }
export async function DELETE(request: Request, params: Params) { return change(request, params, true); }
