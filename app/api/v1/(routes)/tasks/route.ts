import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { lockProjectPermission } from "@/lib/project-authorization";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { createTaskSchema } from "@/lib/validation";
import { ActivityType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const POST = async (req: NextRequest) => {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = createTaskSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid task" }, { status: 400 });
    const { title, description, status, priority, dueDate } = parsed.data;

    const membership = await getActiveWorkspace(session.user.id);

    if (!membership) {
      return NextResponse.json(
        { error: "You are not a member of any workspace" },
        { status: 400 },
      );
    }
    const project = await getActiveProject(session.user.id, membership.workspaceId);
    if (!project) return NextResponse.json({ error: "Select an accessible project first" }, { status: 404 });

    const task = await prisma.$transaction(async (tx) => {
    await lockProjectPermission(tx, session.user.id, membership.workspaceId, project.id, "manage_tasks");
    const task = await tx.task.create({
      data: {
        title,
        description: description ?? null,
        status: status ?? "TODO",
        priority: priority ?? "MEDIUM",
        dueDate: dueDate ? new Date(dueDate) : null,
        creatorId: session.user.id,
        workspaceId: membership.workspaceId,
        projectId: project.id,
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
    const tasks = await prisma.task.findMany({
      where: { workspaceId: membership.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: Number(pageText) * 50,
      take: 51,
      include: {
        creator: { select: { name: true } },
        assignees: { include: { user: { select: { name: true } } } },
      },
    });

    return NextResponse.json(tasks.slice(0, 50), { status: 200, headers: { "X-Has-More": String(tasks.length > 50) } });
  } catch (error) {
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
};
