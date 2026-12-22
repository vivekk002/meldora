import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { lockWorkspaceWrite, WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { NextRequest, NextResponse } from "next/server";
import { channelScope } from "@/lib/channel-authorization";
import { lockProjectPermission } from "@/lib/project-authorization";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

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

    const channels = await prisma.channel.findMany({
      where: { workspaceId: membership.workspaceId, ...channelScope(session.user.id, "view_chat") },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { messages: true } } },
    });

    return NextResponse.json(channels, { status: 200 });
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

    const input = await readBoundedJson(req, SMALL_JSON_BODY_MAX_BYTES);
    if ("error" in input && input.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
    const body = ("value" in input ? input.value : null) as { name?: unknown; description?: unknown; projectId?: unknown } | null;
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const description = body?.description;
    const projectId = body?.projectId ?? null;
    if (projectId !== null && (typeof projectId !== "string" || !projectId || projectId.length > 128)) return NextResponse.json({ error: "Invalid project" }, { status: 400 });

    if (!name || name.length > 80) {
      return NextResponse.json({ error: "Name must contain 1 to 80 characters" }, { status: 400 });
    }
    if (description !== undefined && description !== null && (typeof description !== "string" || description.length > 500)) {
      return NextResponse.json({ error: "Description must be 500 characters or fewer" }, { status: 400 });
    }

    const membership = await getActiveWorkspace(session.user.id);

    if (!membership) {
      return NextResponse.json(
        { error: "You are not a member of any workspace" },
        { status: 400 },
      );
    }

    const channel = await prisma.$transaction(async (tx) => {
      if (projectId) await lockProjectPermission(tx, session.user.id, membership.workspaceId, projectId, "manage_channels");
      else await lockWorkspaceWrite(tx, session.user.id, membership.workspaceId);
      return tx.channel.create({
        data: {
          name,
          description: typeof description === "string" ? description.trim() || null : null,
          workspaceId: membership.workspaceId,
          projectId,
        },
      });
    });

    return NextResponse.json(channel, { status: 201 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) {
      return NextResponse.json({ error: "Workspace not found or write access denied" }, { status: 404 });
    }
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
};
