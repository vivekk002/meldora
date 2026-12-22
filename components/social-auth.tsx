"use client";

import { trackFunnelEvent } from "@/lib/analytics";
import { useAuth, useSignIn } from "@clerk/nextjs";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function SocialAuth({ role }: { role?: "ADMIN" | "MEMBER" }) {
  const { signIn } = useSignIn();
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function start(strategy: "oauth_google" | "oauth_github") {
    setError("");
    setLoading(true);
    try {
      sessionStorage.setItem("meldora-signup-role", role ?? "MEMBER");
      if (isSignedIn) {
        router.push("/auth/complete");
        return;
      }
      if (role) trackFunnelEvent("signup_started", { method: "oauth" });
      const result = await signIn.sso({
        strategy,
        redirectUrl: "/auth/complete",
        redirectCallbackUrl: "/sso-callback",
      });
      if (result.error) setError(result.error.message);
    } catch {
      setError("Unable to start sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-4 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Button type="button" variant="outline" className="w-full enabled:cursor-pointer" disabled={loading || !isLoaded} onClick={() => start("oauth_google")}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.19 3.32v2.77h3.54c2.07-1.91 3.29-4.73 3.29-8.1Z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.27-2.65l-3.54-2.77c-.98.66-2.23 1.06-3.73 1.06-2.87 0-5.3-1.94-6.17-4.55H2.18v2.84A11 11 0 0 0 12 23Z" />
            <path fill="#FBBC05" d="M5.83 14.09A6.6 6.6 0 0 1 5.48 12c0-.73.13-1.43.35-2.09V7.07H2.18a11 11 0 0 0 0 9.86l3.65-2.84Z" />
            <path fill="#EA4335" d="M12 5.36c1.62 0 3.07.56 4.22 1.64l3.16-3.16A10.57 10.57 0 0 0 12 1a11 11 0 0 0-9.82 6.07l3.65 2.84C6.7 7.3 9.13 5.36 12 5.36Z" />
          </svg>
          Google
        </Button>
        <Button type="button" variant="outline" className="w-full" disabled={loading || !isLoaded} onClick={() => start("oauth_github")}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-4">
            <path d="M12 .8a11.2 11.2 0 0 0-3.54 21.83c.56.1.77-.24.77-.54v-2.08c-3.12.68-3.78-1.33-3.78-1.33-.51-1.3-1.24-1.64-1.24-1.64-1.02-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1 1.72 2.63 1.22 3.27.93.1-.72.39-1.22.71-1.5-2.49-.28-5.11-1.25-5.11-5.54 0-1.22.43-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.08 1.15a10.7 10.7 0 0 1 5.6 0c2.13-1.45 3.07-1.15 3.07-1.15.61 1.54.23 2.68.11 2.96.72.78 1.15 1.78 1.15 3.01 0 4.3-2.62 5.25-5.12 5.53.4.35.76 1.03.76 2.08v3.07c0 .3.2.65.78.54A11.2 11.2 0 0 0 12 .8Z" />
          </svg>
          GitHub
        </Button>
      </div>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
    </div>
  );
}
