import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { FileText, CheckSquare, MessageSquare, Users } from "lucide-react";
import Activity from "@/components/dashboard/activity";
import TeamMembers from "@/components/dashboard/team-members";
import QuickActions from "@/components/dashboard/quick-actions";
import NoWorkspace from "@/components/dashboard/no-workspace";

export default async function WorkspacePage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: session.user.id },
    include: { workspace: true },
    orderBy: { joinedAt: "asc" },
  });

  if (!membership) {
    return <NoWorkspace />;
  }

  const workspace = membership.workspace;
  const workspaceId = workspace.id;

  const [documentsCount, tasksCount, messagesCount, membersCount, activities, members] =
    await Promise.all([
      prisma.document.count({ where: { workspaceId } }),
      prisma.task.count({ where: { workspaceId } }),
      prisma.message.count({ where: { channel: { workspaceId } } }),
      prisma.workspaceMember.count({ where: { workspaceId } }),
      prisma.activity.findMany({
        where: { workspaceId },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { user: { select: { name: true, image: true } } },
      }),
      prisma.workspaceMember.findMany({
        where: { workspaceId },
        include: { user: { select: { name: true, email: true, image: true } } },
        orderBy: { joinedAt: "asc" },
      }),
    ]);

  const stats = [
    {
      label: "Documents",
      value: documentsCount,
      icon: FileText,
      accent: "text-primary bg-primary/10",
    },
    {
      label: "Tasks",
      value: tasksCount,
      icon: CheckSquare,
      accent: "text-accent-foreground bg-accent",
    },
    {
      label: "Messages",
      value: messagesCount,
      icon: MessageSquare,
      accent: "text-primary bg-primary/10",
    },
    {
      label: "Members",
      value: membersCount,
      icon: Users,
      accent: "text-accent-foreground bg-accent",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-2xl border border-border bg-card px-6 py-7 shadow-sm sm:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-20 h-56 w-56 rounded-full bg-accent/70 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              Meldora workspace
            </p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {workspace.name}
            </h1>
            {workspace.description && (
              <p className="mt-2 max-w-2xl text-muted-foreground">
                {workspace.description}
              </p>
            )}
          </div>
          <QuickActions />
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card
            key={stat.label}
            className="border-border/80 shadow-sm transition-shadow hover:shadow-md"
          >
            <CardContent className="flex items-center justify-between gap-4 p-5">
              <div>
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <div className="mt-2 text-3xl font-semibold tracking-tight">
                  {stat.value}
                </div>
              </div>
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.accent}`}
              >
                <stat.icon aria-hidden="true" className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-6 xl:col-span-2">
          <Activity activities={activities} />
        </div>
        <div className="flex flex-col gap-6 xl:col-span-1">
          <TeamMembers members={members} />
        </div>
      </div>
    </div>
  );
}
