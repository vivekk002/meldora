import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import AcceptInvite from "@/components/team/accept-invite";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const invitation = await prisma.invitation.findUnique({
    where: { token },
    include: { workspace: true },
  });

  if (!invitation || invitation.expiresAt < new Date()) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <p className="text-muted-foreground">
          This invitation link is invalid or has expired.
        </p>
      </div>
    );
  }

  const emailMatch =
    invitation.email.toLowerCase() === session.user.email?.toLowerCase();

  return (
    <AcceptInvite
      token={token}
      workspaceName={invitation.workspace.name}
      email={invitation.email}
      emailMatch={emailMatch}
    />
  );
}
