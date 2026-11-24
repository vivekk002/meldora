"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";

export default function AcceptInvite({
  token,
  workspaceName,
  email,
  emailMatch,
}: {
  token: string;
  workspaceName: string;
  email: string;
  emailMatch: boolean;
}) {
  const router = useRouter();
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
        router.push("/dashboard/workspace");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to accept invitation");
      }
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
            You have been invited to join the workspace as a collaborator.
          </p>
          {emailMatch ? (
            <Button onClick={accept} disabled={loading} className="w-full">
              {loading ? "Joining..." : "Accept Invite"}
            </Button>
          ) : (
            <p className="text-sm text-destructive">
              This invitation was sent to {email}, but you are logged in with a
              different email address.
            </p>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
