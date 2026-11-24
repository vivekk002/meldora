import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ActivityType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const GET = async () => {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const membership = await prisma.workspaceMember.findFirst({
      where: { userId: session.user.id },
      orderBy: { joinedAt: "asc" },
    });

    if (!membership) {
      return NextResponse.json([], { status: 200 });
    }

    const documents = await prisma.document.findMany({
      where: { workspaceId: membership.workspaceId },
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

    const document = await prisma.document.create({
      data: {
        title,
        content: "",
        authorId: session.user.id,
        workspaceId,
      },
    });

    await prisma.activity.create({
      data: {
        type: ActivityType.DOCUMENT_CREATED,
        metadata: JSON.stringify({ title }),
        userId: session.user.id,
        workspaceId,
        documentId: document.id,
      },
    });

    return NextResponse.json(document, { status: 201 });
  } catch (error) {
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
};
