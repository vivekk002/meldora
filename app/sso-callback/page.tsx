"use client";

import { HandleSSOCallback } from "@clerk/nextjs";
import { openAccount, savedAuthOptions } from "@/lib/complete-auth";
import { useRouter } from "next/navigation";

export default function SSOCallback() {
  const router = useRouter();
  return <HandleSSOCallback
    navigateToApp={async ({ session, decorateUrl }) => {
      if (session?.currentTask) return;
      await openAccount(savedAuthOptions(), decorateUrl, router.replace);
    }}
    navigateToSignIn={() => router.replace("/login")}
    navigateToSignUp={() => router.replace("/signup")}
  />;
}
