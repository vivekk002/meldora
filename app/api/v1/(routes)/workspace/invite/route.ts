import { sendInvitation } from "@/realtime/email.cjs";
import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { canInviteToProject } from "@/lib/project-permissions";
import { z } from "zod";
import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { lockWorkspaceManage, WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";
import { reserveInvitationEmail } from "@/lib/invitation-email-quota";

const inviteSchema = z.object({
  email: z.string().trim().email().max(320),
  role: z.enum(["ADMIN", "MEMBER", "VIEWER"]).default("MEMBER"),
  projectId: z.string().min(1).max(128).optional(),
  projectRoleId: z.string().min(1).max(128).optional(),
}).refine(({ projectId, projectRoleId, role }) =>
  Boolean(projectId) === Boolean(projectRoleId) && !(role === "ADMIN" && projectId),
  "Choose a project and a project role together."
);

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
      select: { id: true, email: true, role: true, token: true, expiresAt: true, projectRole: { select: { name: true, project: { select: { name: true } } } } },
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

    const body = await readBoundedJson(req, SMALL_JSON_BODY_MAX_BYTES);
    if ("error" in body) return NextResponse.json({ error: body.error === "too_large" ? "Request is too large" : "Invalid invitation" }, { status: body.error === "too_large" ? 413 : 400 });
    const parsed = inviteSchema.safeParse(body.value);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    const { email, role, projectId, projectRoleId } = parsed.data;

    const membership = await getActiveWorkspace(session.user.id);

    if (!membership || membership.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const token = randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const result = await prisma.$transaction(async (tx) => {
      await lockWorkspaceManage(tx, session.user.id, membership.workspaceId);
      if (projectId && projectRoleId) {
        const grant = await tx.projectRole.findFirst({
          where: { id: projectRoleId, projectId, workspaceId: membership.workspaceId },
          select: { permissions: true },
        });
        if (!grant || !canInviteToProject(role, grant.permissions)) return null;
      }
      const emailAllowed = await reserveInvitationEmail(tx, membership.workspaceId);
      const invitation = await tx.invitation.create({
        data: { email, role, token, expiresAt, workspaceId: membership.workspaceId, projectId, projectRoleId },
      });
      return { invitation, limited: !emailAllowed };
    });

    if (!result) return NextResponse.json({ error: "Choose an available project role compatible with this workspace role." }, { status: 400 });
    return NextResponse.json(
      {
        invitation: result.invitation,
        delivery: result.limited ? "limited" : await sendInvitation(result.invitation),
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
