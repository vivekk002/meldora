import { ClerkProvider } from "@clerk/nextjs";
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
    redirect(`/login?return_to=${encodeURIComponent(`/invite/${token}`)}`);
  }

  const invitation = await prisma.invitation.findUnique({
    where: { token },
    include: { workspace: true, projectRole: { select: { name: true, project: { select: { name: true } } } } },
  });

  if (!invitation || invitation.expiresAt < new Date()) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="max-w-md text-center"><h1 className="text-xl font-semibold">Invitation unavailable</h1><p className="mt-3 text-sm text-muted-foreground">This link may have expired, already been used, or been revoked. Ask the workspace admin for a new invitation.</p></div>
      </div>
    );
  }

  const emailMatch =
    invitation.email.toLowerCase() === session.user.email?.toLowerCase();

  return (
    <ClerkProvider>
      <AcceptInvite
        token={token}
        workspaceName={invitation.workspace.name}
        email={invitation.email}
        emailMatch={emailMatch}
        projectRole={invitation.projectRole}
        workspaceRole={invitation.role}
      />
    </ClerkProvider>
  );
}
