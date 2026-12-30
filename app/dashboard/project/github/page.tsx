import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { WorkPage, WorkPageHeader } from "@/components/dashboard/work-page";
import ProjectGitHubClient from "@/components/projects/project-github-client";

export default async function ProjectGitHubPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return <NoWorkspace />;

  const project = await getActiveProject(session.user.id, workspace.workspaceId, "view_work");
  if (!project) {
    return (
      <WorkPage className="max-w-4xl">
        <WorkPageHeader title="GitHub" description="GitHub repositories are organized by project." />
        <p className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
          Choose an accessible project in{" "}
          <Link href="/dashboard/projects" className="text-primary underline underline-offset-4">
            Projects
          </Link>{" "}
          before viewing project repositories.
        </p>
      </WorkPage>
    );
  }

  const isAdmin = workspace.role === "ADMIN";
  const [linkedRows, availableRows] = await Promise.all([
    prisma.projectGitHubRepository.findMany({
      where: {
        projectId: project.id,
        workspaceId: workspace.workspaceId,
        repositoryMapping: { status: "ACTIVE" },
      },
      select: {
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

  const repositories = linkedRows.map((row) => ({
    id: row.repositoryMapping.id,
    fullName: row.repositoryMapping.repository.fullName,
    htmlUrl: row.repositoryMapping.repository.htmlUrl,
    isPrivate: row.repositoryMapping.repository.isPrivate,
    defaultBranch: row.repositoryMapping.repository.defaultBranch,
  }));

  const availableRepositories = availableRows.map((row) => ({
    id: row.id,
    fullName: row.repository.fullName,
    htmlUrl: row.repository.htmlUrl,
    isPrivate: row.repository.isPrivate,
    defaultBranch: row.repository.defaultBranch,
  }));

  const mappingIds = repositories.map((repo) => repo.id);
  const work = projectWorkScope(session.user.id, project.id, "view_work");

  const [pullRequests, issues, deployments] = mappingIds.length
    ? await Promise.all([
        prisma.gitHubPullRequestReference.findMany({
          where: { workspaceId: workspace.workspaceId, repositoryMappingId: { in: mappingIds } },
          select: {
            id: true,
            repositoryMappingId: true,
            number: true,
            title: true,
            state: true,
            isDraft: true,
            htmlUrl: true,
            authorLogin: true,
            headBranch: true,
            baseBranch: true,
            updatedAt: true,
            repositoryMapping: { select: { repository: { select: { fullName: true } } } },
            links: {
              where: {
                workspaceId: workspace.workspaceId,
                OR: [{ task: { is: work } }, { decision: { is: work } }],
              },
              select: {
                task: { select: { id: true, title: true } },
                decision: { select: { id: true, title: true } },
              },
            },
          },
          orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
          take: 100,
        }),
        prisma.gitHubIssueReference.findMany({
          where: { workspaceId: workspace.workspaceId, repositoryMappingId: { in: mappingIds } },
          select: {
            id: true,
            repositoryMappingId: true,
            number: true,
            title: true,
            state: true,
            htmlUrl: true,
            authorLogin: true,
            updatedAt: true,
            repositoryMapping: { select: { repository: { select: { fullName: true } } } },
          },
          orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
          take: 100,
        }),
        prisma.gitHubDeploymentReference.findMany({
          where: { workspaceId: workspace.workspaceId, repositoryMappingId: { in: mappingIds } },
          select: {
            id: true,
            repositoryMappingId: true,
            environment: true,
            state: true,
            ref: true,
            sha: true,
            environmentUrl: true,
            updatedAt: true,
            repositoryMapping: { select: { repository: { select: { fullName: true } } } },
          },
          orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
          take: 100,
        }),
      ])
    : [[], [], []];

  return (
    <ProjectGitHubClient
      key={project.id}
      context={`${workspace.workspace.name} / ${project.name}`}
      projectId={project.id}
      isAdmin={isAdmin}
      repositories={repositories}
      availableRepositories={availableRepositories}
      pullRequests={pullRequests.map((pr) => ({
        id: pr.id,
        repositoryMappingId: pr.repositoryMappingId,
        repositoryName: pr.repositoryMapping.repository.fullName,
        number: pr.number,
        title: pr.title,
        state: pr.state,
        isDraft: pr.isDraft,
        htmlUrl: pr.htmlUrl,
        authorLogin: pr.authorLogin,
        headBranch: pr.headBranch,
        baseBranch: pr.baseBranch,
        updatedAt: pr.updatedAt ? pr.updatedAt.toISOString() : null,
        linkedTasks: pr.links.flatMap((link) => (link.task ? [link.task] : [])),
        linkedDecisions: pr.links.flatMap((link) => (link.decision ? [link.decision] : [])),
      }))}
      issues={issues.map((issue) => ({
        id: issue.id,
        repositoryMappingId: issue.repositoryMappingId,
        repositoryName: issue.repositoryMapping.repository.fullName,
        number: issue.number,
        title: issue.title,
        state: issue.state,
        htmlUrl: issue.htmlUrl,
        authorLogin: issue.authorLogin,
        updatedAt: issue.updatedAt ? issue.updatedAt.toISOString() : null,
      }))}
      deployments={deployments.map((dep) => ({
        id: dep.id,
        repositoryMappingId: dep.repositoryMappingId,
        repositoryName: dep.repositoryMapping.repository.fullName,
        environment: dep.environment,
        state: dep.state,
        ref: dep.ref,
        sha: dep.sha,
        environmentUrl: dep.environmentUrl,
        updatedAt: dep.updatedAt ? dep.updatedAt.toISOString() : null,
      }))}
    />
  );
}
