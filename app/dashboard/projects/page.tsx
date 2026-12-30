import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import NoWorkspace from "@/components/dashboard/no-workspace";
import ProjectsClient from "@/components/projects/projects-client";
import { getActiveProject } from "@/lib/active-project";
import { hasProjectPermission, PROJECT_PERMISSIONS } from "@/lib/project-permissions";

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ project?: string | string[] }> }) {
  const session = await auth();
  if (!session?.user.id) redirect("/login");
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return <NoWorkspace />;
  const admin = workspace.role === "ADMIN";
  const projects = await prisma.project.findMany({
    where: { workspaceId: workspace.workspaceId, OR: [
      { workspace: { members: { some: { userId: session.user.id, role: "ADMIN" } } } },
      { members: { some: { userId: session.user.id } } },
    ] },
    select: {
      id: true,
      name: true,
      description: true,
      isDefault: true,
      githubRepositories: {
        where: { repositoryMapping: { status: "ACTIVE" } },
        select: {
          repositoryMapping: {
            select: {
              id: true,
              repository: { select: { fullName: true, htmlUrl: true, defaultBranch: true } },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      roles: { select: { id: true, name: true, permissions: true, _count: { select: { members: true } } }, orderBy: { name: "asc" } },
      members: {
        orderBy: { userId: "asc" },
        select: { userId: true, roleId: true, role: { select: { name: true, permissions: true } }, membership: { select: { user: { select: { name: true, email: true } } } } },
      },
    },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }, { id: "asc" }],
  });
  const canSeeMembers = admin || (workspace.role !== "VIEWER" && projects.some((project) => project.members.some((member) => member.userId === session.user.id && member.role.permissions.includes("manage_members"))));
  const [workspaceMembers, workspaceRepositories] = await Promise.all([
    canSeeMembers
      ? prisma.workspaceMember.findMany({
          where: { workspaceId: workspace.workspaceId, workspace: { members: { some: { userId: session.user.id } } } },
          select: { userId: true, role: true, user: { select: { name: true, email: true } } },
          orderBy: [{ joinedAt: "asc" }, { userId: "asc" }],
        })
      : Promise.resolve([]),
    admin
      ? prisma.workspaceGitHubRepository.findMany({
          where: { workspaceId: workspace.workspaceId, status: "ACTIVE" },
          select: {
            id: true,
            repository: { select: { fullName: true, htmlUrl: true, defaultBranch: true } },
          },
          orderBy: { repository: { fullName: "asc" } },
        })
      : Promise.resolve([]),
  ]);
  const query = await searchParams;
  const requested = Array.isArray(query.project) ? query.project[0] : query.project;
  const activeProject = await getActiveProject(session.user.id, workspace.workspaceId);
  return <ProjectsClient
    isAdmin={admin}
    requestedProjectId={requested}
    activeProjectId={activeProject?.id}
    projects={projects.map((project) => {
      const permissions = project.members.find((member) => member.userId === session.user.id)?.role.permissions ?? [];
      return {
        ...project,
        repositories: project.githubRepositories.map((item) => ({
          id: item.repositoryMapping.id,
          fullName: item.repositoryMapping.repository.fullName,
          htmlUrl: item.repositoryMapping.repository.htmlUrl,
          defaultBranch: item.repositoryMapping.repository.defaultBranch,
        })),
        roles: project.roles.map((role) => ({ id: role.id, name: role.name, permissions: role.permissions, memberCount: role._count.members })),
        yourRole: admin ? "Workspace admin" : project.members.find((member) => member.userId === session.user.id)?.role.name ?? "No project role",
        effectivePermissions: PROJECT_PERMISSIONS.filter((permission) => permission !== "manage_github" && hasProjectPermission(workspace.role, permissions, permission)),
        canViewWork: admin || permissions.includes("view_work"),
        canManageMembers: admin || (workspace.role !== "VIEWER" && permissions.includes("manage_members")),
        canManageRoles: admin || (workspace.role !== "VIEWER" && permissions.includes("manage_roles")),
        grantablePermissions: admin ? null : permissions,
        members: project.members.map((member) => ({ userId: member.userId, roleId: member.roleId, roleName: member.role.name, name: member.membership.user.name, email: member.membership.user.email })),
      };
    })}
    workspaceMembers={workspaceMembers.map((member) => ({ userId: member.userId, workspaceRole: member.role, name: member.user.name, email: member.user.email }))}
    workspaceRepositories={workspaceRepositories.map((item) => ({ id: item.id, fullName: item.repository.fullName, htmlUrl: item.repository.htmlUrl, defaultBranch: item.repository.defaultBranch }))}
  />;
}
