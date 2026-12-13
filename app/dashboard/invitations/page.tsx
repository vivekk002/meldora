import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function InvitationsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const [identity, membership] = await Promise.all([currentUser(), getActiveWorkspace(session.user.id)]);
  const email = identity?.primaryEmailAddress;
  const verified = email?.verification?.status === "verified" && email.emailAddress.toLowerCase() === session.user.email?.toLowerCase();
  const now = new Date();
  const invitations = verified ? await prisma.invitation.findMany({
    where: { email: { equals: email.emailAddress, mode: "insensitive" }, workspace: { members: { none: { userId: session.user.id } } } },
    select: { id: true, token: true, role: true, expiresAt: true, workspace: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  }) : [];
  return <div className="mx-auto max-w-3xl space-y-6">
    <div className="border-b border-border pb-6"><h1 className="text-2xl font-semibold">Your invitations</h1><p className="mt-2 text-sm text-muted-foreground">Invitations for you to join other workspaces.</p></div>
    <Card><CardHeader><CardTitle>Invitations received</CardTitle><p className="text-sm text-muted-foreground">These are addressed to your verified primary email. Showing up to 100 recent invitations.</p></CardHeader><CardContent>
      {!verified ? <p className="text-sm text-muted-foreground">Verify your primary email to see invitations addressed to you.</p> : invitations.length === 0 ? <p className="text-sm text-muted-foreground">No invitations to join a workspace.</p> :
        <ul className="divide-y">{invitations.map((invitation) => {
          const expired = invitation.expiresAt <= now;
          const date = invitation.expiresAt.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
          return <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div><p className="break-words font-medium">{invitation.workspace.name}</p><p className="mt-1 text-sm text-muted-foreground"><span className="capitalize">{invitation.role.toLowerCase()}</span> - {expired ? "Expired on" : "Active - expires"} {date} UTC</p>{expired && <p className="mt-1 text-sm text-muted-foreground">Ask the workspace admin for a new invitation.</p>}</div>
            {!expired && <Button asChild variant="outline"><Link href={`/invite/${encodeURIComponent(invitation.token)}`}>Review invitation</Link></Button>}
          </li>;
        })}</ul>}
    </CardContent></Card>
    {membership?.role === "ADMIN" && <p className="text-sm text-muted-foreground">Looking for invitation links created for this workspace? <Link href="/dashboard/team#workspace-invitations" className="text-primary underline underline-offset-4">Open workspace team</Link>.</p>}
  </div>;
}
