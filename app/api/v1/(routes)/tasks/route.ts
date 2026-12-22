import { assigneeFilter, eligibleMembers, InvalidAssignee, setTaskAssignees, taskPeople } from "@/lib/task-assignees";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { lockProjectPermission } from "@/lib/project-authorization";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { createTaskSchema } from "@/lib/validation";
import { readBoundedJson } from "@/lib/bounded-json";
import { TASK_BODY_MAX_BYTES } from "@/lib/task-limits";
import { ActivityType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const POST = async (req: NextRequest) => {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await readBoundedJson(req, TASK_BODY_MAX_BYTES);
    if ("error" in body) return NextResponse.json({ error: body.error === "too_large" ? "Task request is too large" : "Invalid task" }, { status: body.error === "too_large" ? 413 : 400 });
    const parsed = createTaskSchema.safeParse(body.value);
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

      const assigned = parsed.data.assigneeIds ?? [];
      if (assigned.length) await setTaskAssignees(tx, membership.workspaceId, project.id, task.id, session.user.id, assigned);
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
        where: { ...eligibleMembers(membership.workspaceId, project.id), userId: { notIn: [session.user.id, ...assigned] } },
        select: { userId: true },
      });
      await tx.notification.createMany({ data: members.map(({ userId }) => ({ recipientId: userId, workspaceId: membership.workspaceId, activityId: activity.id })) });
      return tx.task.findUniqueOrThrow({ where: { id: task.id }, include: taskPeople });
    });

    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Workspace not found or write access denied" }, { status: 404 });
    if (error instanceof InvalidAssignee) return NextResponse.json({ error: error.message }, { status: 400 });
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
      where: { workspaceId: membership.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work"), ...assigneeFilter(req.nextUrl.searchParams.get("assignee") || "all", session.user.id) },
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
