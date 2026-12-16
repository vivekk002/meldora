import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { projectWorkScope } from "@/lib/active-project";
import { channelScope } from "@/lib/channel-authorization";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const active = await getActiveWorkspace(session.user.id);
  if (!active) return NextResponse.json({ error: "Channel not found" }, { status: 404 });
  const { id } = await params;
  const channel = await prisma.channel.findFirst({ where: { id, workspaceId: active.workspaceId, ...channelScope(session.user.id, "send_messages") }, select: { projectId: true } });
  if (!channel?.projectId) return NextResponse.json({ error: "Channel not found" }, { status: 404 });
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim();
  const page = Number(request.nextUrl.searchParams.get("page") ?? 0);
  const kind = request.nextUrl.searchParams.get("kind") ?? "document";
  if (!["document", "task", "decision"].includes(kind) || query.length > 100 || !Number.isSafeInteger(page) || page < 0 || page > 10000) return NextResponse.json({ error: "Invalid search" }, { status: 400 });
  const args = {
    where: { workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, channel.projectId, "view_work"), title: { contains: query, mode: "insensitive" as const } },
    select: { id: true, title: true }, orderBy: [{ title: "asc" as const }, { id: "asc" as const }], skip: page * 20, take: 21,
  };
  const rows = kind === "task" ? await prisma.task.findMany(args) : kind === "decision" ? await prisma.decision.findMany(args) : await prisma.document.findMany(args);
  return NextResponse.json({ items: rows.slice(0, 20), hasMore: rows.length > 20 });
}
