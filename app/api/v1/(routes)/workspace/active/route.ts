import { auth } from "@/lib/auth";
import { ACTIVE_WORKSPACE_COOKIE } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (typeof body?.workspaceId !== "string" || !body.workspaceId || body.workspaceId.length > 128)
    return NextResponse.json({ error: "Invalid workspace" }, { status: 400 });
  const membership = await prisma.workspaceMember.findUnique({
    where: { userId_workspaceId: { userId: session.user.id, workspaceId: body.workspaceId } },
    select: { workspaceId: true },
  });
  if (!membership) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ACTIVE_WORKSPACE_COOKIE, membership.workspaceId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return response;
}
