import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import ChatClient, { type MessageItem } from "@/components/chat/chat-client";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { hasWorkspaceCapability } from "@/lib/workspace-authorization";
import { channelScope } from "@/lib/channel-authorization";
import { getActiveProject, projectPermissionScope } from "@/lib/active-project";
import { hasProjectPermission } from "@/lib/project-permissions";
import { getWorkLinkContext } from "@/lib/work-link-context";
import { WorkContextSwitch } from "@/components/dashboard/work-context-switch";
import { safeSharedWorkPath } from "@/lib/safe-work-return";

const INITIAL_MESSAGE_PAGE_SIZE = 50;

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

  // Fetch accessible project metadata and the viewer's project role permissions in one query (no 3xN loop).
  const [activeProject, rawProjects] = await Promise.all([
    scope === "project"
      ? project
        ? prisma.project.findFirst({ where: { id: project, workspaceId: membership.workspaceId, ...projectPermissionScope(session.user.id, "view_chat") }, select: { id: true, name: true, isDefault: true } })
        : getActiveProject(session.user.id, membership.workspaceId, "view_chat")
      : Promise.resolve(null),
    prisma.project.findMany({
      where: { workspaceId: membership.workspaceId, ...projectPermissionScope(session.user.id, "view_chat") },
      select: {
        id: true,
        name: true,
        members: { where: { userId: session.user.id }, select: { role: { select: { permissions: true } } }, take: 1 },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const projectAccess = rawProjects.map((item) => {
    const perms = item.members[0]?.role.permissions;
    return {
      id: item.id,
      name: item.name,
      canWrite: hasProjectPermission(membership.role, perms, "send_messages"),
      canManage: hasProjectPermission(membership.role, perms, "manage_channels"),
      canViewWork: hasProjectPermission(membership.role, perms, "view_work"),
      canViewChat: hasProjectPermission(membership.role, perms, "view_chat"),
    };
  });

  if (scope === "project" && (!activeProject || !projectAccess.some((p) => p.id === activeProject.id && p.canViewChat))) {
    return <p className="text-sm text-muted-foreground">You do not have access to chat in this project.</p>;
  }

  const channels = await prisma.channel.findMany({
    where: { workspaceId: membership.workspaceId, ...channelScope(session.user.id, "view_chat"), ...(activeProject ? { projectId: activeProject.id } : {}) },
    include: { project: { select: { name: true } } },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }, { id: "asc" }],
  });

  const workspaceWrite = hasWorkspaceCapability(membership.role, "write");
  const accessByProject = new Map(projectAccess.map((p) => [p.id, p]));
  const serialized = channels.map((c) => {
    const grant = c.projectId ? accessByProject.get(c.projectId) : undefined;
    return {
      id: c.id,
      name: c.name,
      description: c.description,
      projectId: c.projectId,
      isDefault: c.isDefault,
      projectName: c.project?.name ?? null,
      canWrite: c.projectId ? Boolean(grant?.canWrite) : workspaceWrite,
      canAttach: c.projectId ? Boolean(grant?.canViewWork) : false,
    };
  });

  const initialChannelId =
    (typeof channel === "string" && serialized.some((item) => item.id === channel) ? channel : undefined) ??
    (activeProject ? serialized[0]?.id : serialized.find((c) => !c.projectId && c.isDefault)?.id ?? serialized.find((c) => !c.projectId)?.id) ??
    undefined;

  // SSR the first 50 messages for the active channel so first paint shows real messages immediately.
  let initialMessages: MessageItem[] = [];
  let initialHasMore = false;
  let initialReadBoundary: { through: string; since: string } | null = null;
  if (initialChannelId) {
    const [[{ readThrough }], unread, page] = await Promise.all([
      prisma.$queryRaw<{ readThrough: Date }[]>`SELECT clock_timestamp() AS "readThrough"`,
      prisma.$queryRaw<{ createdAt: Date }[]>`SELECT "createdAt" FROM "AppNotification" WHERE "recipientId" = ${session.user.id} AND "workspaceId" = ${membership.workspaceId} AND "channelId" = ${initialChannelId} AND "type" = 'CHAT_MESSAGE' AND "readAt" IS NULL LIMIT 1`,
      prisma.message.findMany({
        where: { channelId: initialChannelId, channel: { workspaceId: membership.workspaceId, ...channelScope(session.user.id, "view_chat") } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: INITIAL_MESSAGE_PAGE_SIZE + 1,
        include: { author: { select: { id: true, name: true, image: true } } },
      }),
    ]);
    initialHasMore = page.length > INITIAL_MESSAGE_PAGE_SIZE;
    const rows = page.slice(0, INITIAL_MESSAGE_PAGE_SIZE).reverse();
    const [documents, work] = rows.length ? await Promise.all([
      prisma.$queryRaw<{ messageId: string; id: string; title: string }[]>`SELECT md."messageId", d."id", d."title" FROM "MessageDocument" md JOIN "Message" msg ON msg."id" = md."messageId" JOIN "Channel" c ON c."id" = msg."channelId" AND c."workspaceId" = md."workspaceId" JOIN "Document" d ON d."id" = md."documentId" AND d."workspaceId" = md."workspaceId" JOIN "WorkspaceMember" m ON m."workspaceId" = c."workspaceId" LEFT JOIN "ProjectMember" pm ON pm."projectId" = d."projectId" AND pm."workspaceId" = d."workspaceId" AND pm."userId" = m."userId" LEFT JOIN "ProjectRole" pr ON pr."id" = pm."roleId" AND pr."projectId" = pm."projectId" AND pr."workspaceId" = pm."workspaceId" WHERE c."id" = ${initialChannelId} AND c."workspaceId" = ${membership.workspaceId} AND c."isPrivate" = false AND m."userId" = ${session.user.id} AND (m."role" = 'ADMIN' OR 'view_work' = ANY(pr."permissions")) AND md."messageId" IN (${Prisma.join(rows.map((m) => m.id))})`,
      prisma.$queryRaw<{ messageId: string; id: string; title: string; kind: "task" | "decision" }[]>`
      SELECT link."messageId", COALESCE(t."id", d."id") AS "id", COALESCE(t."title", d."title") AS "title", CASE WHEN t."id" IS NOT NULL THEN 'task' ELSE 'decision' END AS "kind"
      FROM "MessageWorkLink" link JOIN "Message" msg ON msg."id" = link."messageId"
      JOIN "Channel" c ON c."id" = msg."channelId" AND c."workspaceId" = link."workspaceId" AND c."projectId" IS NOT NULL
      LEFT JOIN "Task" t ON t."id" = link."taskId" AND t."workspaceId" = c."workspaceId" AND t."projectId" = c."projectId"
      LEFT JOIN "Decision" d ON d."id" = link."decisionId" AND d."workspaceId" = c."workspaceId" AND d."projectId" = c."projectId"
      JOIN "WorkspaceMember" wm ON wm."workspaceId" = c."workspaceId" AND wm."userId" = ${session.user.id}
      LEFT JOIN "ProjectMember" pm ON pm."projectId" = c."projectId" AND pm."workspaceId" = c."workspaceId" AND pm."userId" = wm."userId"
      LEFT JOIN "ProjectRole" pr ON pr."id" = pm."roleId" AND pr."projectId" = pm."projectId" AND pr."workspaceId" = pm."workspaceId"
      WHERE c."id" = ${initialChannelId} AND c."workspaceId" = ${membership.workspaceId} AND NOT c."isPrivate"
        AND (wm."role" = 'ADMIN' OR ('view_chat' = ANY(pr."permissions") AND 'view_work' = ANY(pr."permissions")))
        AND (t."id" IS NOT NULL OR d."id" IS NOT NULL) AND link."messageId" IN (${Prisma.join(rows.map((m) => m.id))})`,
    ]) : [[], []];
    const byMessage = new Map(documents.map((item) => [item.messageId, { id: item.id, title: item.title }]));
    const workByMessage = new Map(work.map(({ messageId, ...item }) => [messageId, item]));
    initialMessages = rows.map((m) => ({
      id: m.id,
      content: m.content,
      createdAt: m.createdAt.toISOString(),
      author: m.author,
      document: byMessage.get(m.id) ?? null,
      work: workByMessage.get(m.id) ?? null,
    }));
    if (readThrough && unread[0]) {
      initialReadBoundary = { through: readThrough.toISOString(), since: unread[0].createdAt.toISOString() };
    }
  }

  return (
    <ChatClient
      key={activeProject?.id ?? "workspace"}
      currentUserId={session.user.id}
      currentUserName={session.user.name ?? "You"}
      initialChannels={serialized}
      workspaceWrite={workspaceWrite}
      projects={projectAccess.map(({ id, name, canManage, canWrite, canViewWork }) => ({ id, name, canManage, canWrite, canViewWork }))}
      projectContextId={activeProject?.id}
      initialChannelId={initialChannelId}
      initialMessages={initialMessages}
      initialHasMore={initialHasMore}
      initialReadBoundary={initialReadBoundary}
    />
  );
}
