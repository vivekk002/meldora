"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { safeSharedWorkPath, WORK_RETURN_STORAGE_KEY } from "@/lib/safe-work-return";

export default function CompleteAuthentication() {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) { router.replace("/login"); return; }
    const role = sessionStorage.getItem("meldora-signup-role") === "ADMIN" ? "ADMIN" : "MEMBER";
    fetch("/api/v1/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    }).then(async (response) => {
      if (!response.ok) throw new Error((await response.json()).error || "Account setup failed.");
      sessionStorage.removeItem("meldora-signup-role");
      let destination: string | null = null;
      try { destination = safeSharedWorkPath(sessionStorage.getItem(WORK_RETURN_STORAGE_KEY)); sessionStorage.removeItem(WORK_RETURN_STORAGE_KEY); } catch { /* Fall back to the workspace directory. */ }
      router.replace(destination || "/dashboard");
      router.refresh();
    }).catch((err) => setError(err instanceof Error ? err.message : "Account setup failed."));
  }, [isLoaded, isSignedIn, router]);

  return <main className="p-8 text-center">{error || "Completing sign in..."}</main>;
}
