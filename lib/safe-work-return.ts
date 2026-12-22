import { templatePath } from "./decision-template";

/** Only allow known internal work and invitation links as post-authentication destinations. */
export function safeSharedWorkPath(value: string | null | undefined): string | null {
  if (!value || value.length > 2048 || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  if (value === templatePath) return value;
  try {
    const url = new URL(value, "https://meldora.invalid");
    if (url.origin !== "https://meldora.invalid" || url.hash) return null;
    const validId = (id: string | null) => Boolean(id && id.length <= 128 && /^[A-Za-z0-9_-]+$/.test(id));
    if (/^\/invite\/[a-f0-9]{48}$/.test(value)) return value;
    const isTask = url.pathname === "/dashboard/tasks" && validId(url.searchParams.get("task"));
    const isDecision = url.pathname === "/dashboard/decisions" && validId(url.searchParams.get("decision"));
    const doc = url.pathname.match(/^\/dashboard\/documents\/([A-Za-z0-9_-]{1,128})$/);
    const channel = validId(url.searchParams.get("channel"));
    const chatScope = url.searchParams.get("scope");
    const chatProject = url.searchParams.get("project");
    const isChat = url.pathname === "/dashboard/chat" && channel && ((!chatScope && !chatProject) || (chatScope === "project" && validId(chatProject)));
    if (!isTask && !isDecision && !doc && !isChat) return null;
    return `${url.pathname}${url.search}`;
  } catch { return null; }
}

export const WORK_RETURN_STORAGE_KEY = "meldora:shared-work-return";
