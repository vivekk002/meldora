import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WorkPage, WorkPageHeader } from "@/components/dashboard/work-page";

export default async function InvitationsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const [identity, membership] = await Promise.all([currentUser(), getActiveWorkspace(session.user.id)]);
  const email = identity?.primaryEmailAddress;
  const verified = email?.verification?.status === "verified" && email.emailAddress.toLowerCase() === session.user.email?.toLowerCase();
  const now = new Date();
  const invitations = verified ? await prisma.invitation.findMany({
    where: { email: { equals: email.emailAddress, mode: "insensitive" }, workspace: { members: { none: { userId: session.user.id } } } },
    select: { id: true, token: true, role: true, expiresAt: true, projectRole: { select: { name: true, project: { select: { name: true } } } }, workspace: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  }) : [];
  return <WorkPage>
    <WorkPageHeader context="Account" title="Your invitations" description="Invitations for you to join other workspaces." />
    <div className={`grid min-w-0 items-start gap-5 ${membership?.role === "ADMIN" ? "lg:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]" : ""}`}>
      <Card>
        <CardHeader className="border-b border-border pb-3.5"><CardTitle className="text-base font-semibold">Invitations received</CardTitle><p className="text-xs text-muted-foreground">These are addressed to your verified primary email. Showing up to 100 recent invitations.</p></CardHeader>
        <CardContent>
          {!verified ? <p className="text-sm text-muted-foreground">Verify your primary email to see invitations addressed to you.</p> : invitations.length === 0 ? <p className="text-sm text-muted-foreground">No invitations to join a workspace.</p> :
            <ul className="divide-y divide-border/70">{invitations.map((invitation) => {
              const expired = invitation.expiresAt <= now;
              const date = invitation.expiresAt.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
              return <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 last:pb-0">
                <div><p className="break-words text-sm font-medium">{invitation.workspace.name}</p><p className="mt-0.5 text-xs tabular-nums text-muted-foreground"><span className="capitalize">{invitation.role.toLowerCase()}</span>{invitation.projectRole && <> · {invitation.projectRole.project.name} ({invitation.projectRole.name})</>} - {expired ? "Expired on" : "Active - expires"} {date} UTC</p>{expired && <p className="mt-1 text-xs text-muted-foreground">Ask the workspace admin for a new invitation.</p>}</div>
                {!expired && <Button asChild size="sm" variant="outline"><Link href={`/invite/${encodeURIComponent(invitation.token)}`}>Review invitation</Link></Button>}
              </li>;
            })}</ul>}
        </CardContent>
      </Card>
      {membership?.role === "ADMIN" && (
        <aside className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground">Workspace invitations</h2>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">Looking for invitation links you created for teammates in your active workspace?</p>
          <Link href="/dashboard/team#workspace-invitations" className="mt-3 inline-flex text-xs font-medium text-primary underline underline-offset-4">Open workspace team</Link>
        </aside>
      )}
    </div>
  </WorkPage>;
}
