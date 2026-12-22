import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { ACTIVE_PROJECT_COOKIE, projectPermissionScope } from "@/lib/active-project";
import { prisma } from "@/lib/prisma";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const input = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in input && input.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  const body = ("value" in input ? input.value : null) as { projectId?: unknown; permission?: unknown } | null;
  if (typeof body?.projectId !== "string" || !body.projectId || body.projectId.length > 128) return NextResponse.json({ error: "Invalid project" }, { status: 400 });
  if (body.permission !== undefined && (typeof body.permission !== "string" || !["view_work", "view_chat", "manage_tasks", "manage_documents"].includes(body.permission))) return NextResponse.json({ error: "Invalid permission" }, { status: 400 });
  const permission = body.permission === "view_chat" ? "view_chat" : body.permission === "manage_tasks" ? "manage_tasks" : body.permission === "manage_documents" ? "manage_documents" : "view_work";
  const scope = permission === "manage_tasks" || permission === "manage_documents"
    ? { AND: [projectPermissionScope(session.user.id, "view_work"), projectPermissionScope(session.user.id, permission)] }
    : projectPermissionScope(session.user.id, permission);
  const project = await prisma.project.findFirst({ where: { id: body.projectId, workspaceId: workspace.workspaceId, ...scope }, select: { id: true } });
  if (!project) return NextResponse.json({ error: "Project not found or access denied" }, { status: 404 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ACTIVE_PROJECT_COOKIE, project.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return response;
}
