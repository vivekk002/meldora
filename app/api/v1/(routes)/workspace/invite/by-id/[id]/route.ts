import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const result = await prisma.invitation.deleteMany({
    where: { id, expiresAt: { gt: new Date() }, workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } } },
  });
  if (!result.count) return NextResponse.json({ error: "Invitation not found or no longer pending" }, { status: 404 });
  return NextResponse.json({ message: "Invitation revoked" });
}
