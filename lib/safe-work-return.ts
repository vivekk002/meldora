/** Only allow known internal work links as post-authentication destinations. */
export function safeSharedWorkPath(value: string | null | undefined): string | null {
  if (!value || value.length > 2048 || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value, "https://meldora.invalid");
    if (url.origin !== "https://meldora.invalid" || url.hash) return null;
    const validId = (id: string | null) => Boolean(id && id.length <= 128 && /^[A-Za-z0-9_-]+$/.test(id));
    const isTask = url.pathname === "/dashboard/tasks" && validId(url.searchParams.get("task"));
    const isDecision = url.pathname === "/dashboard/decisions" && validId(url.searchParams.get("decision"));
    const doc = url.pathname.match(/^\/dashboard\/documents\/([A-Za-z0-9_-]{1,128})$/);
    if (!isTask && !isDecision && !doc) return null;
    return `${url.pathname}${url.search}`;
  } catch { return null; }
}

export const WORK_RETURN_STORAGE_KEY = "meldora:shared-work-return";
