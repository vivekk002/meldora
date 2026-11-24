import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { CreateTaskInput } from "@/types/types";
import { ActivityType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const POST = async (req: NextRequest) => {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body: CreateTaskInput = await req.json();
    const { title, description, status, priority, dueDate } = body;

    if (!title) {
      return NextResponse.json(
        { error: "Title is required" },
        { status: 400 },
      );
    }

    const membership = await prisma.workspaceMember.findFirst({
      where: { userId: session.user.id },
      orderBy: { joinedAt: "asc" },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "You are not a member of any workspace" },
        { status: 400 },
      );
    }

    const task = await prisma.task.create({
      data: {
        title,
        description: description ?? null,
        status: status ?? "TODO",
        priority: priority ?? "MEDIUM",
        dueDate: dueDate ? new Date(dueDate) : null,
        creatorId: session.user.id,
        workspaceId: membership.workspaceId,
      },
    });

    await prisma.activity.create({
      data: {
        type: ActivityType.TASK_CREATED,
        metadata: JSON.stringify({ title }),
        userId: session.user.id,
        workspaceId: membership.workspaceId,
        taskId: task.id,
      },
    });

    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
};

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

    const tasks = await prisma.task.findMany({
      where: { workspaceId: membership.workspaceId },
      orderBy: { createdAt: "desc" },
      include: {
        creator: { select: { name: true } },
        assignees: { include: { user: { select: { name: true } } } },
      },
    });

    return NextResponse.json(tasks, { status: 200 });
  } catch (error) {
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
};
