import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { readBoundedJson } from "@/lib/bounded-json";
import { canAccessProject } from "@/lib/project-authorization";
import {
  attachProjectRepository,
  detachProjectRepository,
  InvalidProjectRepository,
  ProjectNotFound,
} from "@/lib/project-service";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { logger } from "@/lib/logger";

type Params = { params: Promise<{ projectId: string }> };

const repoSchema = z.object({
  repositoryMappingId: z.string().trim().min(1).max(128),
});

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const { projectId } = await params;

  const canView = await canAccessProject(session.user.id, workspace.workspaceId, projectId, "view_work");
  if (!canView) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const isAdmin = workspace.role === "ADMIN";
  const [linked, available] = await Promise.all([
    prisma.projectGitHubRepository.findMany({
      where: { projectId, workspaceId: workspace.workspaceId, repositoryMapping: { status: "ACTIVE" } },
      select: {
        repositoryMappingId: true,
        createdAt: true,
        repositoryMapping: {
          select: {
            id: true,
            repository: { select: { fullName: true, htmlUrl: true, isPrivate: true, defaultBranch: true } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    isAdmin
      ? prisma.workspaceGitHubRepository.findMany({
          where: { workspaceId: workspace.workspaceId, status: "ACTIVE" },
          select: {
            id: true,
            repository: { select: { fullName: true, htmlUrl: true, isPrivate: true, defaultBranch: true } },
          },
          orderBy: { repository: { fullName: "asc" } },
        })
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    linked: linked.map((item) => ({
      id: item.repositoryMapping.id,
      fullName: item.repositoryMapping.repository.fullName,
      htmlUrl: item.repositoryMapping.repository.htmlUrl,
      isPrivate: item.repositoryMapping.repository.isPrivate,
      defaultBranch: item.repositoryMapping.repository.defaultBranch,
      linkedAt: item.createdAt.toISOString(),
    })),
    available: available.map((item) => ({
      id: item.id,
      fullName: item.repository.fullName,
      htmlUrl: item.repository.htmlUrl,
      isPrivate: item.repository.isPrivate,
      defaultBranch: item.repository.defaultBranch,
    })),
  });
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const { projectId } = await params;

  try {
    const body = await readBoundedJson(request, 16 * 1024);
    if ("error" in body) return NextResponse.json({ error: body.error === "too_large" ? "Request is too large" : "Invalid request" }, { status: body.error === "too_large" ? 413 : 400 });
    const parsed = repoSchema.safeParse(body.value);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid repository" }, { status: 400 });
    await attachProjectRepository(session.user.id, workspace.workspaceId, projectId, parsed.data.repositoryMappingId);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (error instanceof InvalidProjectRepository) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof ProjectNotFound) return NextResponse.json({ error: error.message }, { status: 404 });
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Only workspace admins can link repositories to projects" }, { status: 403 });
    logger.error("Failed to attach repository to project", { error });
    return NextResponse.json({ error: "Unable to link repository" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const { projectId } = await params;

  try {
    const body = await readBoundedJson(request, 16 * 1024);
    if ("error" in body) return NextResponse.json({ error: body.error === "too_large" ? "Request is too large" : "Invalid request" }, { status: body.error === "too_large" ? 413 : 400 });
    const parsed = repoSchema.safeParse(body.value);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid repository" }, { status: 400 });
    await detachProjectRepository(session.user.id, workspace.workspaceId, projectId, parsed.data.repositoryMappingId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ProjectNotFound) return NextResponse.json({ error: error.message }, { status: 404 });
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Only workspace admins can unlink repositories from projects" }, { status: 403 });
    logger.error("Failed to detach repository from project", { error });
    return NextResponse.json({ error: "Unable to unlink repository" }, { status: 500 });
  }
}
