import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { addProjectMember, changeProjectMemberRole, removeProjectMember, InvalidProjectMembers, ProjectNotFound } from "@/lib/project-service";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { logger } from "@/lib/logger";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

const bodySchema = z.object({ userId: z.string().min(1).max(128), roleId: z.string().min(1).max(128).optional() });
type Context = { params: Promise<{ projectId: string }> };

async function mutate(request: Request, context: Context, operation: "add" | "remove" | "change") {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const { projectId } = await context.params;
  const input = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in input && input.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  const body = bodySchema.safeParse("value" in input ? input.value : null);
  if (!body.success || !projectId || projectId.length > 128 || (operation === "change" && !body.data.roleId)) return NextResponse.json({ error: "Invalid project, member or role" }, { status: 400 });
  try {
    if (operation === "remove") await removeProjectMember(session.user.id, workspace.workspaceId, projectId, body.data.userId);
    else if (operation === "change") await changeProjectMemberRole(session.user.id, workspace.workspaceId, projectId, body.data.userId, body.data.roleId!);
    else await addProjectMember(session.user.id, workspace.workspaceId, projectId, body.data.userId, body.data.roleId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied || error instanceof ProjectNotFound) return NextResponse.json({ error: "Project or member not found, or access denied" }, { status: 404 });
    if (error instanceof InvalidProjectMembers) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2002" || error.code === "P2003")) return NextResponse.json({ error: "Membership changed. Refresh and try again." }, { status: 409 });
    logger.error("Failed to update project member", { error });
    return NextResponse.json({ error: "Unable to update project members" }, { status: 500 });
  }
}

export async function POST(request: Request, context: Context) { return mutate(request, context, "add"); }
export async function PATCH(request: Request, context: Context) { return mutate(request, context, "change"); }
export async function DELETE(request: Request, context: Context) { return mutate(request, context, "remove"); }
