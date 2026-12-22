import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { getActiveWorkspace, ACTIVE_WORKSPACE_COOKIE } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { authorizedWorkspaceWhere } from "@/lib/workspace-authorization";
import { createDefaultProject } from "@/lib/default-project";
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
      return NextResponse.json(
        { error: "No workspace found" },
        { status: 404 },
      );
    }

    const members = await prisma.workspaceMember.findMany({
      where: { workspaceId: membership.workspaceId, workspace: authorizedWorkspaceWhere(session.user.id, "read") },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { joinedAt: "asc" },
    });

    return NextResponse.json(
      {
        workspace: membership.workspace,
        isAdmin: membership.role === "ADMIN",
        members,
      },
      { status: 200 },
    );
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
    const body = ("value" in input ? input.value : null) as { name?: unknown } | null;
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 80) {
      return NextResponse.json({ error: "Workspace name must contain 1 to 80 characters" }, { status: 400 });
    }

    const workspace = await prisma.$transaction(async (tx) => {
      const created = await tx.workspace.create({
        data: { name, members: { create: [{ userId: session.user.id, role: "ADMIN" }] } },
        select: { id: true, name: true },
      });
      await createDefaultProject(tx, created.id, session.user.id);
      return created;
    });

    const response = NextResponse.json(workspace, { status: 201 });
    response.cookies.set(ACTIVE_WORKSPACE_COOKIE, workspace.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
    return response;
  } catch (error) {
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
};
