"use client";

import { trackFunnelEvent } from "@/lib/analytics";
import { announceContextChange } from "@/lib/context-change";

import { useClerk } from "@clerk/nextjs";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";

export default function AcceptInvite({
  token,
  workspaceName,
  email,
  emailMatch,
  projectRole,
  workspaceRole,
}: {
  token: string;
  workspaceName: string;
  email: string;
  emailMatch: boolean;
  projectRole: { name: string; project: { name: string } } | null;
  workspaceRole: string;
}) {
  const router = useRouter();
  const { signOut } = useClerk();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const accept = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/workspace/invite/${token}`, {
        method: "POST",
      });
      if (res.ok) {
        trackFunnelEvent("invite_accepted");
        announceContextChange();
        const result = await res.json();
        const destination = result.chatOnly
          ? `/dashboard/chat?scope=project&project=${encodeURIComponent(result.projectId)}`
          : result.projectId ? "/dashboard/project" : "/dashboard/workspace";
        router.replace(destination);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to accept invitation");
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-primary">
            Join {workspaceName}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-muted-foreground text-sm">
            You’ve been invited as a workspace {workspaceRole.toLowerCase()}.
            {projectRole && <> You’ll join <strong>{projectRole.project.name}</strong> as {projectRole.name}.</>}
          </p>
          {emailMatch ? (
            <Button onClick={accept} disabled={loading} className="w-full">
              {loading ? "Joining..." : "Accept Invite"}
            </Button>
          ) : (
            <div className="space-y-3">
              <p className="break-words text-sm text-destructive">Sign in with {email} to accept this invitation.</p>
              <Button variant="outline" onClick={() => void signOut({ redirectUrl: `/login?return_to=${encodeURIComponent(`/invite/${token}`)}` })}>Sign out and switch accounts</Button>
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}{/expired|not found|no longer available/i.test(error) && " Ask the workspace admin for a new invitation."}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
