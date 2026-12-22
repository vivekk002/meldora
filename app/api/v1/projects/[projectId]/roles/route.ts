import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { saveProjectRole, deleteProjectRole, InvalidProjectRole, ProjectNotFound, ProjectRoleInUse } from "@/lib/project-service";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { logger } from "@/lib/logger";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

const idSchema = z.string().min(1).max(128);
type Context = { params: Promise<{ projectId: string }> };

async function mutate(request: Request, context: Context, operation: "create" | "update" | "delete") {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const { projectId } = await context.params;
  const input = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in input && input.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  const body = ("value" in input ? input.value : null) as { roleId?: unknown; name?: unknown; permissions?: unknown } | null;
  if (!idSchema.safeParse(projectId).success || !body || (operation !== "create" && (typeof body.roleId !== "string" || !idSchema.safeParse(body.roleId).success))) return NextResponse.json({ error: "Invalid project or role" }, { status: 400 });
  try {
    if (operation === "delete") await deleteProjectRole(session.user.id, workspace.workspaceId, projectId, body.roleId as string);
    else await saveProjectRole(session.user.id, workspace.workspaceId, projectId, { name: body.name, permissions: body.permissions }, operation === "update" ? body.roleId as string : undefined);
    return NextResponse.json({ ok: true }, { status: operation === "create" ? 201 : 200 });
  } catch (error) {
    if (error instanceof ZodError) return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid role" }, { status: 400 });
    if (error instanceof WorkspaceWriteDenied || error instanceof ProjectNotFound) return NextResponse.json({ error: "Project or role not found, or access denied" }, { status: 404 });
    if (error instanceof ProjectRoleInUse) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof InvalidProjectRole) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2002" || error.code === "P2003")) return NextResponse.json({ error: "That role name is already used or the role is assigned to members" }, { status: 409 });
    logger.error("Failed to update project role", { error });
    return NextResponse.json({ error: "Unable to update project role" }, { status: 500 });
  }
}

export async function POST(request: Request, context: Context) { return mutate(request, context, "create"); }
export async function PATCH(request: Request, context: Context) { return mutate(request, context, "update"); }
export async function DELETE(request: Request, context: Context) { return mutate(request, context, "delete"); }
