import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { ACTIVE_WORKSPACE_COOKIE } from "@/lib/active-workspace";
import { canInviteToProject } from "@/lib/project-permissions";
import { ACTIVE_PROJECT_COOKIE } from "@/lib/active-project";
import { notifyWorkspace } from "@/lib/app-notifications";

class InvitationRoleChanged extends Error {}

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
    if (email?.verification?.status !== "verified" || invitation.email.toLowerCase() !== email.emailAddress.toLowerCase()) {
      return NextResponse.json(
        { error: "This invitation is for a different email address" },
        { status: 403 },
      );
    }

    const consumed = await prisma.$transaction(async (tx) => {
      const deleted = await tx.invitation.deleteMany({ where: { id: invitation.id, expiresAt: { gt: new Date() } } });
      if (!deleted.count) return null;
      let chatOnly = false;
      const previous = await tx.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: session.user.id, workspaceId: invitation.workspaceId } }, select: { id: true } });
      await tx.workspaceMember.upsert({
        where: { userId_workspaceId: { userId: session.user.id, workspaceId: invitation.workspaceId } },
        create: { userId: session.user.id, workspaceId: invitation.workspaceId, role: invitation.role },
        update: {},
      });
      if (invitation.projectId && invitation.projectRoleId) {
        const { projectId, workspaceId, projectRoleId } = invitation;
        await tx.$queryRaw`SELECT "id" FROM "Project" WHERE "id" = ${projectId} AND "workspaceId" = ${workspaceId} FOR UPDATE`;
        const grant = await tx.projectRole.findFirst({
          where: { id: projectRoleId, projectId, workspaceId },
          select: { permissions: true },
        });
        if (!grant || !canInviteToProject(invitation.role, grant.permissions)) {
          throw new InvitationRoleChanged();
        }
        // A pending invitation must never overwrite a newer project assignment.
        const assigned = await tx.projectMember.upsert({
          where: { projectId_userId: { projectId, userId: session.user.id } },
          create: { projectId, workspaceId, roleId: projectRoleId, userId: session.user.id },
          update: {},
          select: { role: { select: { permissions: true } } },
        });
        chatOnly = !assigned.role.permissions.includes("view_work") && assigned.role.permissions.includes("view_chat");
      }
      if (!previous) await notifyWorkspace(tx, { workspaceId: invitation.workspaceId, actorId: session.user.id, type: "MEMBER_JOINED", adminsOnly: true });
      return { chatOnly };
    });
    if (!consumed) return NextResponse.json({ error: "Invitation is no longer available" }, { status: 404 });

    const response = NextResponse.json({ message: "Joined workspace", projectId: invitation.projectId, chatOnly: consumed.chatOnly }, { status: 200 });
    if (invitation.projectId) response.cookies.set(ACTIVE_PROJECT_COOKIE, invitation.projectId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
    response.cookies.set(ACTIVE_WORKSPACE_COOKIE, invitation.workspaceId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
    return response;
  } catch (error) {
    if (error instanceof InvitationRoleChanged) return NextResponse.json({ error: "The project role changed. Ask the admin for a new invitation." }, { status: 409 });
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
