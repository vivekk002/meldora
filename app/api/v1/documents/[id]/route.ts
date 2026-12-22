import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { lockProjectPermission } from "@/lib/project-authorization";
import { notifyWorkspace } from "@/lib/app-notifications";
import { updateDocumentSchema } from "@/lib/validation";
import { readBoundedJson } from "@/lib/bounded-json";
import { DOCUMENT_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const active = await getActiveWorkspace(session.user.id);
    if (!active) return NextResponse.json({ error: "Document not found" }, { status: 404 });
    const project = await getActiveProject(session.user.id, active.workspaceId);
    if (!project) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    const document = await prisma.document.findFirst({
      where: { id, workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") },
      include: { author: { select: { name: true, image: true } } },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    return NextResponse.json(document, { status: 200 });
  } catch (error) {
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const active = await getActiveWorkspace(session.user.id);
    if (!active) return NextResponse.json({ error: "Document not found" }, { status: 404 });
    if (active.role === "VIEWER") return NextResponse.json({ error: "Document not found" }, { status: 404 });
    const body = await readBoundedJson(req, DOCUMENT_JSON_BODY_MAX_BYTES);
    if ("error" in body) return NextResponse.json({ error: body.error === "too_large" ? "Document request is too large" : "Invalid document update" }, { status: body.error === "too_large" ? 413 : 400 });
    const parsed = updateDocumentSchema.safeParse(body.value);
    if (!parsed.success) return NextResponse.json({ error: "Invalid document update" }, { status: 400 });
    const { title, content, expectedUpdatedAt } = parsed.data;
    const project = await getActiveProject(session.user.id, active.workspaceId);
    if (!project) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    const document = await prisma.$transaction(async (tx) => {
      await lockProjectPermission(tx, session.user.id, active.workspaceId, project.id, "manage_documents");
      const previous = await tx.$queryRaw<{ title: string; content: string }[]>`SELECT "title", "content" FROM "Document" WHERE "id" = ${id} AND "workspaceId" = ${active.workspaceId} AND "projectId" = ${project.id} FOR UPDATE`;
      if (!previous.length) return null;
      const permitted = await tx.document.findFirst({ where: { id, workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, project.id, "manage_documents"), OR: [{ authorId: session.user.id }, { workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } } }] }, select: { updatedAt: true } });
      if (!permitted) return null;
      if (permitted.updatedAt.toISOString() !== expectedUpdatedAt) return { conflict: true as const };
      const result = await tx.document.updateMany({
        where: { id, workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, project.id, "manage_documents"), OR: [{ authorId: session.user.id }, { workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } } }] },
        data: { ...(title !== undefined ? { title } : {}), ...(content !== undefined ? { content } : {}), updatedAt: new Date(Math.max(Date.now(), permitted.updatedAt.getTime() + 1)) },
      });
      if (!result.count) return null;
      if ((title !== undefined && title !== previous[0].title) || (content !== undefined && content !== previous[0].content)) {
        await tx.activity.create({ data: { workspaceId: active.workspaceId, userId: session.user.id, documentId: id, type: "DOCUMENT_UPDATED", metadata: "{}" } });
        await notifyWorkspace(tx, { workspaceId: active.workspaceId, actorId: session.user.id, type: "DOCUMENT_UPDATED", documentId: id });
      }
      return tx.document.findFirst({ where: { id, workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") } });
    });
    if (!document) return NextResponse.json({ error: "Document not found" }, { status: 404 });
    if ("conflict" in document) return NextResponse.json({ error: "This document changed elsewhere. Copy your changes before reloading." }, { status: 409 });

    return NextResponse.json(document, { status: 200 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Document not found" }, { status: 404 });
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const active = await getActiveWorkspace(session.user.id);
    if (!active) return NextResponse.json({ error: "Document not found" }, { status: 404 });
    const project = await getActiveProject(session.user.id, active.workspaceId);
    if (!project) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    const result = await prisma.$transaction(async (tx) => {
      await lockProjectPermission(tx, session.user.id, active.workspaceId, project.id, "manage_documents");
      return tx.document.deleteMany({ where: { id, workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, project.id, "manage_documents"), OR: [{ authorId: session.user.id }, { workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } } }] } });
    });
    if (!result.count) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    return NextResponse.json({ message: "Document deleted" }, { status: 200 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Document not found" }, { status: 404 });
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
