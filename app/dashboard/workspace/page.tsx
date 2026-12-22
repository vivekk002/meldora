import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Activity from "@/components/dashboard/activity";
import TeamMembers from "@/components/dashboard/team-members";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { authorizedWorkspaceWhere, workspaceResourceScope } from "@/lib/workspace-authorization";
import { projectPermissionScope } from "@/lib/active-project";
import { channelScope } from "@/lib/channel-authorization";
import { getActiveProject } from "@/lib/active-project";
import { WorkspaceProjects } from "@/components/dashboard/workspace-projects";
import QuickActions from "@/components/dashboard/quick-actions";
import { GettingStarted } from "@/components/dashboard/getting-started";

export default async function WorkspacePage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const membership = await getActiveWorkspace(session.user.id);

  if (!membership) {
    return <NoWorkspace />;
  }

  const workspace = membership.workspace;
  const workspaceId = workspace.id;
  const readableWorkspace = authorizedWorkspaceWhere(session.user.id, "read");

  const [documentsCount, tasksCount, messagesCount, membersCount, activities, members, projects, activeProject, pendingInvitation] =
    await Promise.all([
      prisma.document.count({ where: { workspaceId, ...workspaceResourceScope(session.user.id, "read"), project: { is: projectPermissionScope(session.user.id, "view_work") } } }),
      prisma.task.count({ where: { workspaceId, ...workspaceResourceScope(session.user.id, "read"), project: { is: projectPermissionScope(session.user.id, "view_work") } } }),
      prisma.message.count({ where: { channel: { workspaceId, ...channelScope(session.user.id, "view_chat") } } }),
      prisma.workspaceMember.count({ where: { workspaceId, workspace: readableWorkspace } }),
      prisma.activity.findMany({
        where: { workspaceId, workspace: readableWorkspace, OR: [{ task: { is: { project: { is: projectPermissionScope(session.user.id, "view_work") } } } }, { document: { is: { project: { is: projectPermissionScope(session.user.id, "view_work") } } } }] },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { user: { select: { name: true, image: true } }, task: { select: { title: true, project: { select: { name: true } } } }, document: { select: { title: true, project: { select: { name: true } } } } },
      }),
      prisma.workspaceMember.findMany({
        where: { workspaceId, workspace: readableWorkspace },
        include: { user: { select: { name: true, email: true, image: true } } },
        orderBy: { joinedAt: "asc" },
      }),
      prisma.project.findMany({ where: { workspaceId, ...projectPermissionScope(session.user.id, "view_work") }, select: { id: true, name: true, description: true, isDefault: true }, orderBy: [{ isDefault: "desc" }, { name: "asc" }] }),
      getActiveProject(session.user.id, workspaceId),
      membership.role === "ADMIN" ? prisma.invitation.findFirst({ where: { workspaceId, expiresAt: { gt: new Date() } }, select: { id: true } }) : Promise.resolve(null),
    ]);

  const projectIds = projects.map((project) => project.id);
  const [taskProjects, documentProjects, decisionProjects] = projectIds.length ? await Promise.all([
    prisma.project.findMany({ where: { id: { in: projectIds }, workspaceId, ...projectPermissionScope(session.user.id, "manage_tasks") }, select: { id: true } }),
    prisma.project.findMany({ where: { id: { in: projectIds }, workspaceId, ...projectPermissionScope(session.user.id, "manage_documents") }, select: { id: true } }),
    prisma.project.findMany({ where: { id: { in: projectIds }, workspaceId, ...projectPermissionScope(session.user.id, "manage_decisions") }, select: { id: true } }),
  ]) : [[], [], []];
  const taskProjectIds = new Set(taskProjects.map((project) => project.id));
  const documentProjectIds = new Set(documentProjects.map((project) => project.id));
  const quickActionProjects = projects.map((project) => ({ id: project.id, name: project.name, canCreateTask: taskProjectIds.has(project.id), canCreateDocument: documentProjectIds.has(project.id) }));

  const decisionScope = activeProject && {
    workspaceId, projectId: activeProject.id, status: "DECIDED" as const,
    project: { is: projectPermissionScope(session.user.id, "view_work") },
  };
  const [decided, linked] = decisionScope ? await Promise.all([
    prisma.decision.findFirst({ where: decisionScope, select: { id: true }, orderBy: { updatedAt: "desc" } }),
    prisma.decision.findFirst({ where: { ...decisionScope, links: { some: {} } }, select: { id: true }, orderBy: { updatedAt: "desc" } }),
  ]) : [null, null];

  const stats = [
    { label: "Tasks", value: tasksCount },
    { label: "Documents", value: documentsCount },
    { label: "Messages", value: messagesCount },
    { label: "Members", value: membersCount },
  ];

  return (
    <div className="flex w-full max-w-7xl min-w-0 flex-col gap-5 lg:gap-6">
      <GettingStarted
        key={`${session.user.id}:${workspaceId}`}
        userId={session.user.id}
        workspaceId={workspaceId}
        hasProject={projects.length > 0}
        projectName={activeProject?.name}
        decisionId={linked?.id ?? decided?.id}
        hasLinkedWork={Boolean(linked)}
        hasTeam={membersCount > 1}
        hasInvitation={Boolean(pendingInvitation)}
        isAdmin={membership.role === "ADMIN"}
        canCreateDecision={decisionProjects.some(p => p.id === activeProject?.id)}
        headerLeft={
          <div className="flex min-w-0 items-center gap-3.5">
            <div aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-base font-semibold text-primary">
              {workspace.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Workspace overview</p>
              <h1 className="mt-0.5 break-words text-balance text-2xl font-semibold tracking-tight text-foreground">{workspace.name}</h1>
              {workspace.description && <p className="mt-1 max-w-2xl break-words text-pretty text-sm text-muted-foreground">{workspace.description}</p>}
            </div>
          </div>
        }
        headerStats={
          <section aria-label="Workspace totals" className="shrink-0">
            <p className="sr-only">Work and conversations visible to you</p>
            <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-4">
              {stats.map((stat, index) => (
                <div key={stat.label} className={`min-w-24 px-4 py-2 ${index > 1 ? "border-t border-border sm:border-t-0" : ""} ${index % 2 === 1 ? "border-l border-border" : index > 0 ? "sm:border-l sm:border-border" : ""}`}>
                  <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                  <dd className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        }
      />

      <div className="grid min-w-0 gap-5 lg:gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,1fr)] xl:items-start">
        <div className="flex min-w-0 flex-col gap-5 lg:gap-6">
          <WorkspaceProjects projects={projects} activeProjectId={activeProject?.id} isAdmin={membership.role === "ADMIN"} />
          <Activity activities={activities} />
        </div>
        <div className="flex min-w-0 flex-col gap-5 lg:gap-6 xl:sticky xl:top-20">
          <QuickActions projects={quickActionProjects} activeProjectId={activeProject?.id} />
          <TeamMembers members={members} isAdmin={membership.role === "ADMIN"} />
        </div>
      </div>
    </div>
  );
}
