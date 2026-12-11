import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { lockWorkspaceWrite, WorkspaceWriteDenied, workspaceResourceScope } from "@/lib/workspace-authorization";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { notifyWorkspace } from "@/lib/app-notifications";
import { updateDocumentSchema } from "@/lib/validation";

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

    const document = await prisma.document.findFirst({
      where: { id, workspaceId: active.workspaceId, ...workspaceResourceScope(session.user.id, "read") },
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
    const parsed = updateDocumentSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Invalid document update" }, { status: 400 });
    const { title, content, expectedUpdatedAt } = parsed.data;

    const document = await prisma.$transaction(async (tx) => {
      await lockWorkspaceWrite(tx, session.user.id, active.workspaceId);
      const previous = await tx.$queryRaw<{ title: string; content: string }[]>`SELECT "title", "content" FROM "Document" WHERE "id" = ${id} AND "workspaceId" = ${active.workspaceId} FOR UPDATE`;
      if (!previous.length) return null;
      const permitted = await tx.document.findFirst({ where: { id, workspaceId: active.workspaceId, ...workspaceResourceScope(session.user.id, "write"), OR: [{ authorId: session.user.id }, { workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } } }] }, select: { updatedAt: true } });
      if (!permitted) return null;
      if (permitted.updatedAt.toISOString() !== expectedUpdatedAt) return { conflict: true as const };
      const result = await tx.document.updateMany({
        where: { id, workspaceId: active.workspaceId, ...workspaceResourceScope(session.user.id, "write"), OR: [{ authorId: session.user.id }, { workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } } }] },
        data: { ...(title !== undefined ? { title } : {}), ...(content !== undefined ? { content } : {}), updatedAt: new Date(Math.max(Date.now(), permitted.updatedAt.getTime() + 1)) },
      });
      if (!result.count) return null;
      if ((title !== undefined && title !== previous[0].title) || (content !== undefined && content !== previous[0].content)) await notifyWorkspace(tx, { workspaceId: active.workspaceId, actorId: session.user.id, type: "DOCUMENT_UPDATED", documentId: id });
      return tx.document.findFirst({ where: { id, workspaceId: active.workspaceId, ...workspaceResourceScope(session.user.id, "read") } });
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

    const result = await prisma.document.deleteMany({ where: { id, workspaceId: active.workspaceId, ...workspaceResourceScope(session.user.id, "write"), OR: [{ authorId: session.user.id }, { workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } } }] } });
    if (!result.count) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    return NextResponse.json({ message: "Document deleted" }, { status: 200 });
  } catch (error) {
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
