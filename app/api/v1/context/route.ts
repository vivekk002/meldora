import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { ACTIVE_WORKSPACE_COOKIE, getActiveWorkspace } from "@/lib/active-workspace";
import { ACTIVE_PROJECT_COOKIE, getActiveProject, projectPermissionScope } from "@/lib/active-project";
import { prisma } from "@/lib/prisma";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

export async function GET() {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return NextResponse.json({ workspaceId: null, workProjectId: null, chatProjectId: null });
  const [work, chat] = await Promise.all([getActiveProject(session.user.id, workspace.workspaceId), getActiveProject(session.user.id, workspace.workspaceId, "view_chat")]);
  return NextResponse.json({ workspaceId: workspace.workspaceId, workProjectId: work?.id ?? null, chatProjectId: chat?.id ?? null }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const input = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in input && input.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  const body = ("value" in input ? input.value : null) as { workspaceId?: unknown; projectId?: unknown; permission?: unknown } | null;
  if (!body || typeof body.workspaceId !== "string" || !body.workspaceId || body.workspaceId.length > 128 || (body.projectId !== null && (typeof body.projectId !== "string" || !body.projectId || body.projectId.length > 128)) || typeof body.permission !== "string" || !["view_work", "view_chat"].includes(body.permission)) return NextResponse.json({ error: "Invalid context" }, { status: 400 });
  const membership = await prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: session.user.id, workspaceId: body.workspaceId } }, select: { workspaceId: true } });
  if (!membership) return NextResponse.json({ error: "Workspace unavailable" }, { status: 404 });
  if (body.projectId) {
    const project = await prisma.project.findFirst({ where: { id: body.projectId, workspaceId: membership.workspaceId, ...projectPermissionScope(session.user.id, body.permission === "view_chat" ? "view_chat" : "view_work") }, select: { id: true } });
    if (!project) return NextResponse.json({ error: "Project unavailable" }, { status: 404 });
  }
  const response = NextResponse.json({ ok: true });
  const options = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 };
  response.cookies.set(ACTIVE_WORKSPACE_COOKIE, membership.workspaceId, options);
  response.cookies.set(ACTIVE_PROJECT_COOKIE, body.projectId ?? "", { ...options, ...(body.projectId ? {} : { maxAge: 0 }) });
  return response;
}
