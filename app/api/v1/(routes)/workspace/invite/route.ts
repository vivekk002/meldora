import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { lockWorkspaceManage, WorkspaceWriteDenied } from "@/lib/workspace-authorization";

export const GET = async () => {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const membership = await getActiveWorkspace(session.user.id);

    if (!membership || membership.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const invitations = await prisma.invitation.findMany({
      where: {
        workspaceId: membership.workspaceId,
        workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, email: true, role: true, token: true, expiresAt: true },
    });

    const now = Date.now();
    return NextResponse.json(invitations.map((invite) => ({ ...invite, token: invite.expiresAt.getTime() > now ? invite.token : null, isExpired: invite.expiresAt.getTime() <= now })), { status: 200 });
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

    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const role = body?.role ?? "MEMBER";

    if (!email || email.length > 320 || !email.includes("@")) {
      return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
    }
    if (role !== "ADMIN" && role !== "MEMBER" && role !== "VIEWER") {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    const membership = await getActiveWorkspace(session.user.id);

    if (!membership || membership.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const token = randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invitation = await prisma.$transaction(async (tx) => {
      await lockWorkspaceManage(tx, session.user.id, membership.workspaceId);
      return tx.invitation.create({
        data: { email, role, token, expiresAt, workspaceId: membership.workspaceId },
      });
    });

    return NextResponse.json(
      {
        invitation,
        inviteUrl: `/invite/${token}`,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
};
