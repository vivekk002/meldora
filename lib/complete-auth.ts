"use client";

import { trackFunnelEvent } from "./analytics";
import { safeSharedWorkPath, WORK_RETURN_STORAGE_KEY } from "./safe-work-return";

type Role = "ADMIN" | "MEMBER";
type Purpose = "signup" | "login";
type Options = { role: Role; purpose: Purpose; returnPath?: string | null };

export function savedAuthOptions(): Options {
  try {
    const role = sessionStorage.getItem("meldora-signup-role") === "ADMIN" ? "ADMIN" : "MEMBER";
    return { role, purpose: role === "ADMIN" ? "signup" : "login" };
  } catch {
    return { role: "MEMBER", purpose: "login" };
  }
}

// Run only once Clerk has activated the session. The API resolves identity from its own request.
export async function completeAuth({ role, purpose, returnPath }: Options) {
  const response = await fetch("/api/v1/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role, purpose }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Could not open your account.");
  if (result.user) trackFunnelEvent("signup_completed", { role });
  if (result.workspace) trackFunnelEvent("workspace_created");
  let destination = safeSharedWorkPath(returnPath);
  try {
    destination ??= safeSharedWorkPath(sessionStorage.getItem(WORK_RETURN_STORAGE_KEY));
    sessionStorage.removeItem(WORK_RETURN_STORAGE_KEY);
    sessionStorage.removeItem("meldora-signup-role");
  } catch { /* Navigation also works with storage disabled. */ }
  return destination || (result.workspace ? "/dashboard/workspace" : "/dashboard");
}

export async function openAccount(
  options: Options,
  decorateUrl: (path: string) => string,
  replace: (url: string) => void,
) {
  let destination: string;
  try {
    destination = await completeAuth(options);
  } catch {
    // Keep the authenticated session and retry setup without asking for another code.
    try { sessionStorage.setItem("meldora-signup-role", options.role); } catch { /* Storage is optional. */ }
    destination = "/auth/complete";
  }
  const url = decorateUrl(destination);
  if (url.startsWith("http")) window.location.replace(url);
  else replace(url);
}
