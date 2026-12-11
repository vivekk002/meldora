import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function InvitationsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const identity = await currentUser();
  const email = identity?.primaryEmailAddress;
  const verified = email?.verification?.status === "verified" && email.emailAddress.toLowerCase() === session.user.email?.toLowerCase();
  const invitations = verified ? await prisma.invitation.findMany({
    where: { email: { equals: email.emailAddress, mode: "insensitive" }, expiresAt: { gt: new Date() }, workspace: { members: { none: { userId: session.user.id } } } },
    select: { id: true, token: true, role: true, expiresAt: true, workspace: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  }) : [];
  return <div className="mx-auto max-w-3xl space-y-6">
    <div><h1 className="text-2xl font-bold">Invitations</h1><p className="text-sm text-muted-foreground">Review invitations to join a workspace.</p></div>
    <Card><CardHeader><CardTitle>Pending invitations</CardTitle></CardHeader><CardContent>
      {!verified ? <p className="text-sm text-muted-foreground">Verify your primary email to see your invitations.</p> : invitations.length === 0 ? <p className="text-sm text-muted-foreground">You have no pending invitations.</p> :
        <ul className="divide-y">{invitations.map((invitation) => <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div><p className="font-medium">{invitation.workspace.name}</p><p className="text-sm text-muted-foreground capitalize">{invitation.role.toLowerCase()} · expires {invitation.expiresAt.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" })} UTC</p></div>
          <Button asChild variant="outline"><Link href={`/invite/${encodeURIComponent(invitation.token)}`}>Review invitation</Link></Button>
        </li>)}</ul>}
    </CardContent></Card>
  </div>;
}
