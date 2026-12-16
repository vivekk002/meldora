import { redirect, notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject } from "@/lib/active-project";
import { canAccessProject } from "@/lib/project-authorization";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getWorkLinkContext } from "@/lib/work-link-context";
import { WorkContextSwitch } from "@/components/dashboard/work-context-switch";
import DecisionsClient from "@/components/decisions/decisions-client";

export default async function DecisionsPage({ searchParams }: { searchParams: Promise<{ decision?: string | string[] }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { decision } = await searchParams;
  const decisionId = typeof decision === "string" ? decision : undefined;
  const target = decisionId ? await getWorkLinkContext(session.user.id, "decision", decisionId) : null;
  if (decisionId && !target) notFound();
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return <NoWorkspace />;
  const workspaceId = membership.workspaceId;
  const project = await getActiveProject(session.user.id, workspaceId);
  if (decisionId && target && (target.workspaceId !== workspaceId || target.projectId !== project?.id)) return <WorkContextSwitch kind="decision" id={decisionId} />;
  if (!project) return <p className="text-sm text-muted-foreground">Choose an accessible project in <Link href="/dashboard/projects" className="underline">Projects</Link> before working with decisions.</p>;
  const canWrite = await canAccessProject(session.user.id, workspaceId, project.id, "manage_decisions");
  const members = await prisma.workspaceMember.findMany({ where: { workspaceId, workspace: { members: { some: { userId: session.user.id } } }, OR: [{ role: "ADMIN" }, { projectMemberships: { some: { projectId: project.id, role: { permissions: { has: "view_work" } } } } }] }, select: { user: { select: { id: true, name: true, email: true } } }, orderBy: { joinedAt: "asc" } });
  return <DecisionsClient initialDecisionId={decisionId} workspaceName={project.name} canWrite={canWrite} currentUserId={session.user.id} members={members.map(({ user }) => user)} />;
}
