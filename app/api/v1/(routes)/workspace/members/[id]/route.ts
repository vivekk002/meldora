import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { NextRequest, NextResponse } from "next/server";
import { notifyWorkspace } from "@/lib/app-notifications";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

type Params = { params: Promise<{ id: string }> };
class LastWorkspaceAdmin extends Error {}

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await readBoundedJson(req, SMALL_JSON_BODY_MAX_BYTES);
    if ("error" in body && body.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
    const input = ("value" in body ? body.value : null) as { role?: unknown } | null;
    const role = input?.role;

    if (typeof role !== "string" || !["ADMIN", "MEMBER", "VIEWER"].includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    const target = await prisma.workspaceMember.findFirst({
      where: { id, workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } } },
      select: { workspaceId: true },
    });
    if (!target) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${target.workspaceId}), 931)::text AS "locked"`;
      const locked = await tx.$queryRaw<{ id: string; userId: string; role: string }[]>`
        SELECT "id", "userId", "role" FROM "WorkspaceMember"
        WHERE "workspaceId" = ${target.workspaceId}
          AND ("userId" = ${session.user.id} OR "id" = ${id})
        ORDER BY "id" FOR UPDATE
      `;
      if (!locked.some((member) => member.id === id)) return null;
      if (!locked.some((member) => member.userId === session.user.id && member.role === "ADMIN")) {
        throw new WorkspaceWriteDenied();
      }
      if (role !== "ADMIN" && locked.find((member) => member.id === id)?.role === "ADMIN" && await tx.workspaceMember.count({ where: { workspaceId: target.workspaceId, role: "ADMIN" } }) <= 1) throw new LastWorkspaceAdmin();
      const result = await tx.workspaceMember.updateMany({
        where: {
          id,
          workspaceId: target.workspaceId,
          workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } },
        },
        data: { role: role as "ADMIN" | "MEMBER" | "VIEWER" },
      });
      if (!result.count) return null;
      const changed = locked.find((member) => member.id === id);
      if (changed && changed.role !== role) await notifyWorkspace(tx, { workspaceId: target.workspaceId, actorId: session.user.id, type: "ROLE_CHANGED", recipientId: changed.userId });
      return tx.workspaceMember.findUnique({
        where: { id },
        include: { user: { select: { id: true, name: true, email: true, image: true } } },
      });
    });
    if (!updated) return NextResponse.json({ error: "Member not found" }, { status: 404 });

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    if (error instanceof LastWorkspaceAdmin) return NextResponse.json({ error: "A workspace must have at least one admin" }, { status: 409 });
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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

    const target = await prisma.workspaceMember.findFirst({
      where: { id, workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } } },
      select: { workspaceId: true },
    });
    if (!target) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    const removed = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${target.workspaceId}), 931)::text AS "locked"`;
      const locked = await tx.$queryRaw<{ id: string; userId: string; role: string }[]>`
        SELECT "id", "userId", "role" FROM "WorkspaceMember"
        WHERE "workspaceId" = ${target.workspaceId}
          AND ("userId" = ${session.user.id} OR "id" = ${id})
        ORDER BY "id" FOR UPDATE
      `;
      if (!locked.some((member) => member.id === id)) return false;
      if (!locked.some((member) => member.userId === session.user.id && member.role === "ADMIN")) {
        throw new WorkspaceWriteDenied();
      }
      if (locked.find((member) => member.id === id)?.role === "ADMIN" && await tx.workspaceMember.count({ where: { workspaceId: target.workspaceId, role: "ADMIN" } }) <= 1) throw new LastWorkspaceAdmin();
      const result = await tx.workspaceMember.deleteMany({
        where: {
          id,
          workspaceId: target.workspaceId,
          workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } },
        },
      });
      return result.count > 0;
    });
    if (!removed) return NextResponse.json({ error: "Member not found" }, { status: 404 });

    return NextResponse.json({ message: "Member removed" }, { status: 200 });
  } catch (error) {
    if (error instanceof LastWorkspaceAdmin) return NextResponse.json({ error: "A workspace must have at least one admin" }, { status: 409 });
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
