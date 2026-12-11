"use client";

import { HandleSSOCallback } from "@clerk/nextjs";
import { useRouter } from "next/navigation";

export default function SSOCallback() {
  const router = useRouter();
  return <HandleSSOCallback
    navigateToApp={({ session, decorateUrl }) => {
      if (session?.currentTask) return;
      const url = decorateUrl("/auth/complete");
      if (url.startsWith("http")) window.location.href = url;
      else router.replace(url);
    }}
    navigateToSignIn={() => router.replace("/login")}
    navigateToSignUp={() => router.replace("/signup")}
  />;
}
