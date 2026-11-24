import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

type Params = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { role } = await req.json();

    if (!role || !["ADMIN", "MEMBER", "VIEWER"].includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    const target = await prisma.workspaceMember.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    const current = await prisma.workspaceMember.findFirst({
      where: { userId: session.user.id, workspaceId: target.workspaceId },
    });

    if (current?.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updated = await prisma.workspaceMember.update({
      where: { id },
      data: { role: role as "ADMIN" | "MEMBER" | "VIEWER" },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
    });

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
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

    const target = await prisma.workspaceMember.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    const current = await prisma.workspaceMember.findFirst({
      where: { userId: session.user.id, workspaceId: target.workspaceId },
    });

    if (current?.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.workspaceMember.delete({ where: { id } });

    return NextResponse.json({ message: "Member removed" }, { status: 200 });
  } catch (error) {
    logger.error("Internal server error", { error });
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
