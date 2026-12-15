import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import ChatClient from "@/components/chat/chat-client";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { hasWorkspaceCapability } from "@/lib/workspace-authorization";
import { channelScope } from "@/lib/channel-authorization";
import { getActiveProject, projectPermissionScope } from "@/lib/active-project";
import { canAccessProject } from "@/lib/project-authorization";
import { getWorkLinkContext } from "@/lib/work-link-context";
import { WorkContextSwitch } from "@/components/dashboard/work-context-switch";
import { safeSharedWorkPath } from "@/lib/safe-work-return";

export default async function ChatPage({ searchParams }: { searchParams: Promise<{ channel?: string | string[]; scope?: string; project?: string }> }) {
  const session = await auth();
  const { channel, scope, project } = await searchParams;
  if (!session?.user) {
    const query = new URLSearchParams();
    if (scope) query.set("scope", scope);
    if (project) query.set("project", project);
    if (typeof channel === "string") query.set("channel", channel);
    const destination = safeSharedWorkPath(`/dashboard/chat?${query}`);
    redirect(destination ? `/login?return_to=${encodeURIComponent(destination)}` : "/login");
  }

  const channelId = typeof channel === "string" ? channel : undefined;
  const target = channelId ? await getWorkLinkContext(session.user.id, "channel", channelId) : null;
  if (channelId && (!target || (target.projectId ? scope !== "project" || project !== target.projectId : scope === "project" || Boolean(project)))) notFound();
  const membership = await getActiveWorkspace(session.user.id);

  if (!membership) {
    return <NoWorkspace />;
  }

  if (channelId && target) {
    const selectedChatProject = target.projectId ? await getActiveProject(session.user.id, membership.workspaceId, "view_chat") : null;
    if (target.workspaceId !== membership.workspaceId || (target.projectId && selectedChatProject?.id !== target.projectId)) return <WorkContextSwitch kind="channel" id={channelId} />;
  }
  const activeProject = scope === "project"
    ? project
      ? await prisma.project.findFirst({ where: { id: project, workspaceId: membership.workspaceId, ...projectPermissionScope(session.user.id, "view_chat") }, select: { id: true, name: true, isDefault: true } })
      : await getActiveProject(session.user.id, membership.workspaceId, "view_chat")
    : null;
  const projectChatAllowed = activeProject && await canAccessProject(session.user.id, membership.workspaceId, activeProject.id, "view_chat");
  if (scope === "project" && !projectChatAllowed) return <p className="text-sm text-muted-foreground">You do not have access to chat in this project.</p>;
  const channels = await prisma.channel.findMany({
    where: { workspaceId: membership.workspaceId, ...channelScope(session.user.id, "view_chat"), ...(activeProject ? { projectId: activeProject.id } : {}) },
    include: { project: { select: { name: true } } },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }, { id: "asc" }],
  });

  const projects = await prisma.project.findMany({ where: { workspaceId: membership.workspaceId, ...projectPermissionScope(session.user.id, "view_chat") }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const projectAccess = await Promise.all(projects.map(async (project) => ({ ...project,
    canWrite: await canAccessProject(session.user.id, membership.workspaceId, project.id, "send_messages"),
    canManage: await canAccessProject(session.user.id, membership.workspaceId, project.id, "manage_channels"),
    canViewWork: await canAccessProject(session.user.id, membership.workspaceId, project.id, "view_work"),
  })));
  const workspaceWrite = hasWorkspaceCapability(membership.role, "write");
  const serialized = channels.map((c) => ({
    id: c.id, name: c.name, description: c.description, projectId: c.projectId, isDefault: c.isDefault,
    projectName: c.project?.name ?? null,
    canWrite: c.projectId ? Boolean(projectAccess.find((p) => p.id === c.projectId)?.canWrite) : workspaceWrite,
    canAttach: c.projectId ? Boolean(projectAccess.find((p) => p.id === c.projectId)?.canViewWork) : false,
  }));
  return (
    <ChatClient
      key={activeProject?.id ?? "workspace"}
      currentUserId={session.user.id}
      initialChannels={serialized}
      workspaceWrite={workspaceWrite}
      projects={projectAccess}
      projectContextId={activeProject?.id}
      initialChannelId={typeof channel === "string" && channels.some((item) => item.id === channel) ? channel : undefined}
    />
  );
}
