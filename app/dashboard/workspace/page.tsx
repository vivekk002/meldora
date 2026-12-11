import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { FileText, CheckSquare, MessageSquare, Users } from "lucide-react";
import Activity from "@/components/dashboard/activity";
import TeamMembers from "@/components/dashboard/team-members";
import QuickActions from "@/components/dashboard/quick-actions";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { authorizedWorkspaceWhere, workspaceResourceScope } from "@/lib/workspace-authorization";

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

  const [documentsCount, tasksCount, messagesCount, membersCount, activities, members] =
    await Promise.all([
      prisma.document.count({ where: { workspaceId, ...workspaceResourceScope(session.user.id, "read") } }),
      prisma.task.count({ where: { workspaceId, ...workspaceResourceScope(session.user.id, "read") } }),
      prisma.message.count({ where: { channel: { workspaceId, workspace: readableWorkspace } } }),
      prisma.workspaceMember.count({ where: { workspaceId, workspace: readableWorkspace } }),
      prisma.activity.findMany({
        where: { workspaceId, workspace: readableWorkspace },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { user: { select: { name: true, image: true } } },
      }),
      prisma.workspaceMember.findMany({
        where: { workspaceId, workspace: readableWorkspace },
        include: { user: { select: { name: true, email: true, image: true } } },
        orderBy: { joinedAt: "asc" },
      }),
    ]);

  const stats = [
    {
      label: "Documents",
      value: documentsCount,
      icon: FileText,
    },
    {
      label: "Tasks",
      value: tasksCount,
      icon: CheckSquare,
    },
    {
      label: "Messages",
      value: messagesCount,
      icon: MessageSquare,
    },
    {
      label: "Members",
      value: membersCount,
      icon: Users,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
      <section className="flex flex-col gap-5 border-b border-border pb-6 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="mb-2 text-sm text-muted-foreground">Workspace</p>
          <h1 className="text-3xl font-medium leading-tight sm:text-4xl">
            {workspace.name}
          </h1>
          {workspace.description && (
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
              {workspace.description}
            </p>
          )}
        </div>
        <div className="shrink-0">
          <QuickActions />
        </div>
      </section>

      <section aria-label="Workspace totals" className="grid grid-cols-2 border-b border-border pb-6 md:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="flex min-h-24 items-center gap-4 px-4 first:pl-0 last:border-0 md:border-r md:border-border md:px-6">
            <stat.icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.7} />
            <div className="min-w-0">
              <div className="text-2xl font-medium tabular-nums leading-none">{stat.value}</div>
              <div className="mt-2 text-sm text-muted-foreground">{stat.label}</div>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)]">
        <section className="min-w-0">
          <Activity activities={activities} />
        </section>
        <section className="min-w-0">
          <TeamMembers members={members} />
        </section>
      </div>
    </div>
  );
}
