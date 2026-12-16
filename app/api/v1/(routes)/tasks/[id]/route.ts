import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { lockProjectPermission } from "@/lib/project-authorization";
import { notifyWorkspace } from "@/lib/app-notifications";
import { updateTaskSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const active = await getActiveWorkspace(session.user.id);
    if (!active) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    const project = await getActiveProject(session.user.id, active.workspaceId);
    if (!project) return NextResponse.json({ error: "Task not found" }, { status: 404 });

    const task = await prisma.task.findFirst({
      where: { id, workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") },
      include: {
        creator: { select: { name: true } },
        assignees: { include: { user: { select: { name: true } } } },
      },
    });

    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    return NextResponse.json(task, { status: 200 });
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
    if (!active) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    const parsed = updateTaskSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid task" }, { status: 400 });
    const project = await getActiveProject(session.user.id, active.workspaceId);
    if (!project) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    const { title, description, status, priority, dueDate } = parsed.data;

    const data: {
      title?: string;
      description?: string | null;
      status?: "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "COMPLETED";
      priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
      dueDate?: Date | null;
    } = {};

    if (title !== undefined) data.title = title;
    if (description !== undefined) data.description = description;
    if (status !== undefined) data.status = status;
    if (priority !== undefined) data.priority = priority;
    if (dueDate !== undefined) data.dueDate = dueDate ? new Date(dueDate) : null;

    const task = await prisma.$transaction(async (tx) => {
      await lockProjectPermission(tx, session.user.id, active.workspaceId, project.id, "manage_tasks");
      const previous = await tx.$queryRaw<{ status: string }[]>`SELECT "status"::text FROM "Task" WHERE "id" = ${id} AND "workspaceId" = ${active.workspaceId} AND "projectId" = ${project.id} FOR UPDATE`;
      if (!previous.length) return null;
      const result = await tx.task.updateMany({ where: { id, workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, project.id, "manage_tasks") }, data });
      if (!result.count) return null;
      if (status !== undefined && status !== previous[0].status) await notifyWorkspace(tx, { workspaceId: active.workspaceId, actorId: session.user.id, type: "TASK_STATUS", taskId: id });
      return tx.task.findFirst({ where: { id, workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") } });
    });
    if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

    return NextResponse.json(task, { status: 200 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Task not found" }, { status: 404 });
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
    if (!active) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    const project = await getActiveProject(session.user.id, active.workspaceId);
    if (!project) return NextResponse.json({ error: "Task not found" }, { status: 404 });

    const result = await prisma.$transaction(async (tx) => {
      await lockProjectPermission(tx, session.user.id, active.workspaceId, project.id, "manage_tasks");
      return tx.task.deleteMany({ where: { id, workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, project.id, "manage_tasks") } });
    });
    if (!result.count) return NextResponse.json({ error: "Task not found" }, { status: 404 });

    return NextResponse.json({ message: "Task deleted" }, { status: 200 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
