import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { ACTIVE_WORKSPACE_COOKIE } from "@/lib/active-workspace";
import { notifyWorkspace } from "@/lib/app-notifications";

type Params = { params: Promise<{ token: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const { token } = await params;

    const invitation = await prisma.invitation.findUnique({
      where: { token },
      include: { workspace: true },
    });

    if (!invitation) {
      return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
    }

    if (invitation.expiresAt < new Date()) {
      return NextResponse.json({ error: "Invitation expired" }, { status: 410 });
    }

    return NextResponse.json(
      {
        email: invitation.email,
        role: invitation.role,
        workspace: { id: invitation.workspace.id, name: invitation.workspace.name },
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
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { token } = await params;

    const invitation = await prisma.invitation.findUnique({
      where: { token },
    });

    if (!invitation) {
      return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
    }

    if (invitation.expiresAt < new Date()) {
      return NextResponse.json({ error: "Invitation expired" }, { status: 410 });
    }

    const identity = await currentUser();
    const email = identity?.primaryEmailAddress;
    if (email?.verification?.status !== "verified" || invitation.email.toLowerCase() !== email.emailAddress.toLowerCase() || email.emailAddress.toLowerCase() !== session.user.email?.toLowerCase()) {
      return NextResponse.json(
        { error: "This invitation is for a different email address" },
        { status: 403 },
      );
    }

    const consumed = await prisma.$transaction(async (tx) => {
      const deleted = await tx.invitation.deleteMany({ where: { id: invitation.id, expiresAt: { gt: new Date() } } });
      if (!deleted.count) return false;
      const previous = await tx.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: session.user.id, workspaceId: invitation.workspaceId } }, select: { id: true } });
      await tx.workspaceMember.upsert({
        where: { userId_workspaceId: { userId: session.user.id, workspaceId: invitation.workspaceId } },
        create: { userId: session.user.id, workspaceId: invitation.workspaceId, role: invitation.role },
        update: {},
      });
      if (!previous) await notifyWorkspace(tx, { workspaceId: invitation.workspaceId, actorId: session.user.id, type: "MEMBER_JOINED", adminsOnly: true });
      return true;
    });
    if (!consumed) return NextResponse.json({ error: "Invitation is no longer available" }, { status: 404 });

    const response = NextResponse.json({ message: "Joined workspace" }, { status: 200 });
    response.cookies.set(ACTIVE_WORKSPACE_COOKIE, invitation.workspaceId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
    return response;
  } catch (error) {
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
