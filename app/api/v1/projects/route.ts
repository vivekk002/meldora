import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { createManagedProject, InvalidProjectMembers, InvalidProjectRepository } from "@/lib/project-service";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { logger } from "@/lib/logger";
import { readBoundedJson } from "@/lib/bounded-json";

export async function GET() {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return NextResponse.json([], { status: 200 });
  const projects = await prisma.project.findMany({
    where: { workspaceId: workspace.workspaceId, OR: [
      { workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } } },
      { members: { some: { userId: session.user.id } } },
    ] },
    select: { id: true, name: true, description: true, isDefault: true },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }, { id: "asc" }],
  });
  return NextResponse.json(projects);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  try {
    const body = await readBoundedJson(request, 1024 * 1024);
    if ("error" in body && body.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
    const project = await createManagedProject(session.user.id, workspace.workspaceId, "value" in body ? body.value : null);
    return NextResponse.json({ id: project.id, name: project.name }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid project" }, { status: 400 });
    if (error instanceof InvalidProjectMembers || error instanceof InvalidProjectRepository) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Workspace not found or access denied" }, { status: 404 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") return NextResponse.json({ error: "A selected member is no longer in the workspace" }, { status: 409 });
    logger.error("Failed to create project", { error });
    return NextResponse.json({ error: "Unable to create project" }, { status: 500 });
  }
}
