import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { lockWorkspaceWrite, WorkspaceWriteDenied, workspaceResourceScope } from "@/lib/workspace-authorization";
import { prisma } from "@/lib/prisma";
import { ActivityType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const GET = async () => {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const membership = await getActiveWorkspace(session.user.id);

    if (!membership) {
      return NextResponse.json([], { status: 200 });
    }

    const documents = await prisma.document.findMany({
      where: { workspaceId: membership.workspaceId, ...workspaceResourceScope(session.user.id, "read") },
      orderBy: { updatedAt: "desc" },
      include: { author: { select: { name: true, image: true } } },
    });

    return NextResponse.json(documents, { status: 200 });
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

    const { title, workspaceId } = await req.json();

    if (!title || !workspaceId) {
      return NextResponse.json(
        { error: "Title and workspace are required" },
        { status: 400 },
      );
    }

    const membership = await getActiveWorkspace(session.user.id);
    if (!membership || membership.workspaceId !== workspaceId) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

    const document = await prisma.$transaction(async (tx) => {
    await lockWorkspaceWrite(tx, session.user.id, membership.workspaceId);
    const document = await tx.document.create({
      data: {
        title,
        content: "",
        authorId: session.user.id,
        workspaceId,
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
