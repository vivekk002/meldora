import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { lockProjectPermission } from "@/lib/project-authorization";
import { prisma } from "@/lib/prisma";
import { ActivityType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { createDocumentSchema } from "@/lib/validation";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

export const GET = async (req: NextRequest) => {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const membership = await getActiveWorkspace(session.user.id);

    if (!membership) {
      return NextResponse.json([], { status: 200 });
    }
    const project = await getActiveProject(session.user.id, membership.workspaceId);
    if (!project) return NextResponse.json([], { status: 200 });

    const pageText = req.nextUrl.searchParams.get("page") ?? "0";
    if (!/^\d{1,4}$/.test(pageText) || Number(pageText) > 1000) return NextResponse.json({ error: "Invalid page" }, { status: 400 });
    const documents = await prisma.document.findMany({
      where: { workspaceId: membership.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: Number(pageText) * 50,
      take: 51,
      select: { id: true, title: true, createdAt: true, updatedAt: true, authorId: true, author: { select: { name: true, image: true } } },
    });

    return NextResponse.json(documents.slice(0, 50), { status: 200, headers: { "X-Has-More": String(documents.length > 50) } });
  } catch (error) {
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
};

export const POST = async (req: NextRequest) => {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await readBoundedJson(req, SMALL_JSON_BODY_MAX_BYTES);
    if ("error" in body && body.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
    const parsed = createDocumentSchema.safeParse("value" in body ? body.value : null);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid document" }, { status: 400 });
    const { title, workspaceId } = parsed.data;

    const membership = await getActiveWorkspace(session.user.id);
    if (!membership || membership.workspaceId !== workspaceId) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    const project = await getActiveProject(session.user.id, membership.workspaceId);
    if (!project) return NextResponse.json({ error: "Select an accessible project first" }, { status: 404 });

    const document = await prisma.$transaction(async (tx) => {
    await lockProjectPermission(tx, session.user.id, membership.workspaceId, project.id, "manage_documents");
    const document = await tx.document.create({
      data: {
        title,
        content: "",
        authorId: session.user.id,
        workspaceId,
        projectId: project.id,
      },
    });

    const activity = await tx.activity.create({
      data: {
        type: ActivityType.DOCUMENT_CREATED,
        metadata: JSON.stringify({ title }),
        userId: session.user.id,
        workspaceId,
        documentId: document.id,
      },
    });
    const members = await tx.workspaceMember.findMany({
      where: { workspaceId, userId: { not: session.user.id } },
      select: { userId: true },
    });
    await tx.notification.createMany({ data: members.map(({ userId }) => ({ recipientId: userId, workspaceId, activityId: activity.id })) });
    return document;
    });

    return NextResponse.json(document, { status: 201 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Workspace not found or write access denied" }, { status: 404 });
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
};
