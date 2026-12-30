"use client";

import { completeAuth, savedAuthOptions } from "@/lib/complete-auth";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { AuthLoadingScreen } from "@/components/auth/auth-loading-screen";

export default function CompleteAuthentication() {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const [error, setError] = useState("");

  const started = useRef(false);
  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) { router.replace("/login"); return; }
    if (started.current) return;
    started.current = true;
    void completeAuth(savedAuthOptions()).then(destination => router.replace(destination))
      .catch(err => setError(err instanceof Error ? err.message : "Account setup failed."));
  }, [isLoaded, isSignedIn, router]);

  return (
    <AuthLoadingScreen
      title="Opening your account"
      error={error || undefined}
      onRetry={() => window.location.reload()}
    />
  );
}
