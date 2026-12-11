import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { lockWorkspaceWrite, WorkspaceWriteDenied, workspaceResourceScope } from "@/lib/workspace-authorization";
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

    const membership = await getActiveWorkspace(session.user.id);

    if (!membership) {
      return NextResponse.json(
        { error: "You are not a member of any workspace" },
        { status: 400 },
      );
    }

    const task = await prisma.$transaction(async (tx) => {
    await lockWorkspaceWrite(tx, session.user.id, membership.workspaceId);
    const task = await tx.task.create({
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

    const activity = await tx.activity.create({
      data: {
        type: ActivityType.TASK_CREATED,
        metadata: JSON.stringify({ title }),
        userId: session.user.id,
        workspaceId: membership.workspaceId,
        taskId: task.id,
      },
    });
    const members = await tx.workspaceMember.findMany({
      where: { workspaceId: membership.workspaceId, userId: { not: session.user.id } },
      select: { userId: true },
    });
    await tx.notification.createMany({ data: members.map(({ userId }) => ({ recipientId: userId, workspaceId: membership.workspaceId, activityId: activity.id })) });
    return task;
    });

    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Workspace not found or write access denied" }, { status: 404 });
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

    const membership = await getActiveWorkspace(session.user.id);

    if (!membership) {
      return NextResponse.json([], { status: 200 });
    }

    const tasks = await prisma.task.findMany({
      where: { workspaceId: membership.workspaceId, ...workspaceResourceScope(session.user.id, "read") },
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
