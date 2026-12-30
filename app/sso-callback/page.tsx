"use client";

import { useState } from "react";
import { HandleSSOCallback } from "@clerk/nextjs";
import { openAccount, savedAuthOptions } from "@/lib/complete-auth";
import { useRouter } from "next/navigation";
import { AuthLoadingScreen } from "@/components/auth/auth-loading-screen";

export default function SSOCallback() {
  const router = useRouter();
  const [needsTask, setNeedsTask] = useState(false);

  return (
    <>
      {!needsTask && (
        <AuthLoadingScreen
          title="Signing you in"
          steps={[
            "Completing sign-in…",
            "Verifying your session…",
            "Opening your workspace…",
          ]}
        />
      )}
      <HandleSSOCallback
        navigateToApp={async ({ session, decorateUrl }) => {
          if (session?.currentTask) {
            setNeedsTask(true);
            return;
          }
          await openAccount(savedAuthOptions(), decorateUrl, router.replace);
        }}
        navigateToSignIn={() => router.replace("/login")}
        navigateToSignUp={() => router.replace("/signup")}
      />
    </>
  );
}
