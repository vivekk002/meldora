import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { lockProjectPermission } from "@/lib/project-authorization";
import { prisma } from "@/lib/prisma";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { logger } from "@/lib/logger";

type Params = { params: Promise<{ id: string }> };

const linkSchema = z.object({
  kind: z.enum(["pullRequest", "deployment"]),
  referenceId: z.string().trim().min(1).max(128),
});

export async function GET(request: Request, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const workspace = await getActiveWorkspace(session.user.id);
    if (!workspace) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    const project = await getActiveProject(session.user.id, workspace.workspaceId, "view_work");
    if (!project) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    const { id: taskId } = await params;

    const task = await prisma.task.findFirst({
      where: { id: taskId, workspaceId: workspace.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") },
      select: { id: true, projectId: true },
    });
    if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

    const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 120) ?? "";
    const numberQuery = /^(?:#)?\d+$/.test(query) ? Number(query.replace("#", "")) : null;

    const projectRepos = await prisma.projectGitHubRepository.findMany({
      where: {
        projectId: project.id,
        workspaceId: workspace.workspaceId,
        repositoryMapping: { status: "ACTIVE" },
      },
      select: {
        repositoryMappingId: true,
        repositoryMapping: {
          select: {
            id: true,
            repository: { select: { fullName: true, githubRepositoryId: true } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const mappingIds = projectRepos.map((item) => item.repositoryMappingId);

    const [linkedDeployments, linkedPullRows, availablePulls, availableDeployments] = await Promise.all([
      prisma.gitHubDeploymentLink.findMany({
        where: { workspaceId: workspace.workspaceId, taskId: task.id },
        select: {
          id: true,
          deploymentId: true,
          deployment: {
            select: {
              id: true,
              environment: true,
              state: true,
              ref: true,
              sha: true,
              environmentUrl: true,
              updatedAt: true,
              repositoryMapping: { select: { repository: { select: { fullName: true } } } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.gitHubPullRequestLink.findMany({
        where: { workspaceId: workspace.workspaceId, taskId: task.id },
        select: {
          id: true,
          pullRequestId: true,
          pullRequest: {
            select: {
              id: true,
              number: true,
              title: true,
              state: true,
              isDraft: true,
              mergedAt: true,
              htmlUrl: true,
              repositoryMapping: { select: { repository: { select: { fullName: true } } } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      mappingIds.length
        ? prisma.gitHubPullRequestReference.findMany({
            where: {
              workspaceId: workspace.workspaceId,
              repositoryMappingId: { in: mappingIds },
              ...(query
                ? {
                    OR: [
                      { title: { contains: query, mode: "insensitive" } },
                      ...(numberQuery && numberQuery <= 2147483647 ? [{ number: numberQuery }] : []),
                    ],
                  }
                : {}),
            },
            select: {
              id: true,
              number: true,
              title: true,
              state: true,
              isDraft: true,
              mergedAt: true,
              htmlUrl: true,
              repositoryMapping: { select: { repository: { select: { fullName: true } } } },
            },
            orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            take: 30,
          })
        : Promise.resolve([]),
      mappingIds.length
        ? prisma.gitHubDeploymentReference.findMany({
            where: {
              workspaceId: workspace.workspaceId,
              repositoryMappingId: { in: mappingIds },
              ...(query
                ? {
                    OR: [
                      { environment: { contains: query, mode: "insensitive" } },
                      { ref: { contains: query, mode: "insensitive" } },
                      { sha: { contains: query, mode: "insensitive" } },
                    ],
                  }
                : {}),
            },
            select: {
              id: true,
              environment: true,
              state: true,
              ref: true,
              sha: true,
              environmentUrl: true,
              updatedAt: true,
              repositoryMapping: { select: { repository: { select: { fullName: true } } } },
            },
            orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            take: 30,
          })
        : Promise.resolve([]),
    ]);

    const linkedPrIds = new Set(linkedPullRows.map((row) => row.pullRequestId));
    const linkedDepIds = new Set(linkedDeployments.map((row) => row.deploymentId));

    return NextResponse.json(
      {
        repositories: projectRepos.map((item) => ({
          id: item.repositoryMapping.id,
          fullName: item.repositoryMapping.repository.fullName,
        })),
        linkedPulls: linkedPullRows.map((row) => ({
          id: row.pullRequest.id,
          repositoryName: row.pullRequest.repositoryMapping.repository.fullName,
          number: row.pullRequest.number,
          title: row.pullRequest.title,
          state: row.pullRequest.mergedAt ? "merged" : row.pullRequest.isDraft && row.pullRequest.state === "open" ? "draft" : row.pullRequest.state,
          htmlUrl: row.pullRequest.htmlUrl,
          linked: true,
        })),
        linkedDeployments: linkedDeployments.map((row) => ({
          linkId: row.id,
          id: row.deployment.id,
          repositoryName: row.deployment.repositoryMapping.repository.fullName,
          environment: row.deployment.environment,
          state: row.deployment.state,
          ref: row.deployment.ref,
          sha: row.deployment.sha,
          environmentUrl: row.deployment.environmentUrl,
          updatedAt: row.deployment.updatedAt ? row.deployment.updatedAt.toISOString() : null,
        })),
        pullRequests: availablePulls.map((pr) => ({
          id: pr.id,
          repositoryName: pr.repositoryMapping.repository.fullName,
          number: pr.number,
          title: pr.title,
          state: pr.mergedAt ? "merged" : pr.isDraft && pr.state === "open" ? "draft" : pr.state,
          htmlUrl: pr.htmlUrl,
          linked: linkedPrIds.has(pr.id),
        })),
        deployments: availableDeployments.map((dep) => ({
          id: dep.id,
          repositoryName: dep.repositoryMapping.repository.fullName,
          environment: dep.environment,
          state: dep.state,
          ref: dep.ref,
          sha: dep.sha,
          environmentUrl: dep.environmentUrl,
          updatedAt: dep.updatedAt ? dep.updatedAt.toISOString() : null,
          linked: linkedDepIds.has(dep.id),
        })),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    logger.error("Failed to load task GitHub options", { error });
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const workspace = await getActiveWorkspace(session.user.id);
    if (!workspace) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    const project = await getActiveProject(session.user.id, workspace.workspaceId, "view_work");
    if (!project) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    const { id: taskId } = await params;

    const body = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
    if ("error" in body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const parsed = linkSchema.safeParse(body.value);
    if (!parsed.success) return NextResponse.json({ error: "Invalid link target" }, { status: 400 });

    const created = await prisma.$transaction(async (tx) => {
      await lockProjectPermission(tx, session.user.id, workspace.workspaceId, project.id, "manage_tasks");
      const task = await tx.task.findFirst({
        where: { id: taskId, workspaceId: workspace.workspaceId, projectId: project.id },
        select: { id: true, projectId: true },
      });
      if (!task) return null;

      if (parsed.data.kind === "pullRequest") {
        const pr = await tx.gitHubPullRequestReference.findFirst({
          where: {
            id: parsed.data.referenceId,
            workspaceId: workspace.workspaceId,
            repositoryMapping: {
              status: "ACTIVE",
              projects: { some: { projectId: project.id, workspaceId: workspace.workspaceId } },
            },
          },
          select: { id: true },
        });
        if (!pr) return "unavailable";
        const existing = await tx.gitHubPullRequestLink.findFirst({
          where: { workspaceId: workspace.workspaceId, pullRequestId: pr.id, taskId: task.id },
          select: { id: true },
        });
        if (!existing) {
          await tx.gitHubPullRequestLink.create({
            data: { workspaceId: workspace.workspaceId, pullRequestId: pr.id, taskId: task.id, createdById: session.user.id },
          });
        }
        return "ok";
      }

      const dep = await tx.gitHubDeploymentReference.findFirst({
        where: {
          id: parsed.data.referenceId,
          workspaceId: workspace.workspaceId,
          repositoryMapping: {
            status: "ACTIVE",
            projects: { some: { projectId: project.id, workspaceId: workspace.workspaceId } },
          },
        },
        select: { id: true },
      });
      if (!dep) return "unavailable";
      await tx.gitHubDeploymentLink.upsert({
        where: { taskId_deploymentId: { taskId: task.id, deploymentId: dep.id } },
        update: {},
        create: { workspaceId: workspace.workspaceId, taskId: task.id, deploymentId: dep.id, createdById: session.user.id },
      });
      return "ok";
    });

    if (!created) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    if (created === "unavailable") return NextResponse.json({ error: "Select a PR or deployment from a repository connected to this project" }, { status: 404 });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Permission denied" }, { status: 403 });
    logger.error("Failed to link GitHub item to task", { error });
    return NextResponse.json({ error: "Unable to link item" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const workspace = await getActiveWorkspace(session.user.id);
    if (!workspace) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    const project = await getActiveProject(session.user.id, workspace.workspaceId, "view_work");
    if (!project) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    const { id: taskId } = await params;

    const body = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
    if ("error" in body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const parsed = linkSchema.safeParse(body.value);
    if (!parsed.success) return NextResponse.json({ error: "Invalid link target" }, { status: 400 });

    const removed = await prisma.$transaction(async (tx) => {
      await lockProjectPermission(tx, session.user.id, workspace.workspaceId, project.id, "manage_tasks");
      if (parsed.data.kind === "pullRequest") {
        const result = await tx.gitHubPullRequestLink.deleteMany({
          where: {
            workspaceId: workspace.workspaceId,
            taskId,
            pullRequestId: parsed.data.referenceId,
            task: { is: { projectId: project.id, workspaceId: workspace.workspaceId } },
          },
        });
        return result.count > 0;
      }
      const result = await tx.gitHubDeploymentLink.deleteMany({
        where: {
          workspaceId: workspace.workspaceId,
          taskId,
          deploymentId: parsed.data.referenceId,
          task: { is: { projectId: project.id, workspaceId: workspace.workspaceId } },
        },
      });
      return result.count > 0;
    });

    return removed ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Link not found" }, { status: 404 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Permission denied" }, { status: 403 });
    logger.error("Failed to unlink GitHub item from task", { error });
    return NextResponse.json({ error: "Unable to unlink item" }, { status: 500 });
  }
}
