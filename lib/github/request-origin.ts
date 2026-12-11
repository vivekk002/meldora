import "server-only";

/** Only explicitly configured origins may make browser mutations. */
export function allowedGitHubRequestOrigin(request: Request, requireCallbackOrigin = false) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  let callbackOrigin: string | null = null;
  try {
    if (process.env.GITHUB_APP_CALLBACK_URL) callbackOrigin = new URL(process.env.GITHUB_APP_CALLBACK_URL).origin;
  } catch {
    return false;
  }
  if (requireCallbackOrigin) return origin === callbackOrigin;
  const allowed = (process.env.REALTIME_ALLOWED_ORIGINS || "http://localhost:3000")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (callbackOrigin) allowed.push(callbackOrigin);
  return allowed.includes(origin);
}
