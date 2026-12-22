"use client";

export type FunnelEventMap = {
  cta_click: { location: string; path: string };
  demo_step: { step: "pull" | "decision" | "replacement" };
  template_opened: Record<string, never>;
  invite_accepted: Record<string, never>;
  first_project_access: Record<string, never>;
  linked_decision_opened: { reader: "creator" | "teammate" };
  weekly_decision_use: { visit: "first" | "consecutive" | "returning" };
  signup_started: { method: "email" | "oauth" };
  signup_completed: { role: "ADMIN" | "MEMBER" };
  workspace_created: Record<string, never>;
  activation_milestone: { kind: "decision" | "task" | "document" | "github_pr" };
};

type WindowWithAnalytics = Window & {
  plausible?: (event: string, options?: { props?: Record<string, string> }) => void;
  gtag?: (command: "event", event: string, params?: Record<string, string>) => void;
  posthog?: { capture: (event: string, properties?: Record<string, string>) => void };
};

// Keep identifiers in browser-local keys only. Group repeat use into Monday-based UTC weeks.
export function trackProjectAccess(userId: string, workspaceId: string) {
  try {
    const key = `meldora:access:${userId}:${workspaceId}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    trackFunnelEvent("first_project_access");
  } catch { /* Storage may be disabled. */ }
}

export function trackLinkedDecision(userId: string, workspaceId: string, creator: boolean, now = Date.now()) {
  trackFunnelEvent("linked_decision_opened", { reader: creator ? "creator" : "teammate" });
  try {
    const key = `meldora:weekly:${userId}:${workspaceId}`;
    const week = Math.floor((now / 86400000 + 3) / 7);
    const previous = localStorage.getItem(key);
    if (previous === String(week)) return;
    localStorage.setItem(key, String(week));
    trackFunnelEvent("weekly_decision_use", { visit: !previous ? "first" : Number(previous) === week - 1 ? "consecutive" : "returning" });
  } catch { /* No repeat-use estimate without local storage. */ }
}

function publicPath(path: string) {
  if (path.startsWith("/invite/")) return "/invite";
  if (path.startsWith("/dashboard/")) return path.split("/").slice(0, 3).join("/");
  return path.split(/[?#]/)[0];
}

/**
 * Emit privacy-safe conversion funnel events without user content, emails, or identifiers.
 */
export function trackFunnelEvent<E extends keyof FunnelEventMap>(
  event: E,
  ...[props]: FunnelEventMap[E] extends Record<string, never> ? [] : [FunnelEventMap[E]]
) {
  if (typeof window === "undefined") return;
  const safeProps: Record<string, string> = {};
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (typeof value === "string") safeProps[key] = (key === "path" ? publicPath(value) : value).slice(0, 120);
    }
  }
  try {
    window.dispatchEvent(new CustomEvent("meldora:funnel", { detail: { event, props: safeProps } }));
    const analyticsWindow = window as WindowWithAnalytics;
    analyticsWindow.plausible?.(event, Object.keys(safeProps).length ? { props: safeProps } : undefined);
    analyticsWindow.gtag?.("event", event, safeProps);
    analyticsWindow.posthog?.capture(event, safeProps);

    const endpoint = process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT;
    if (endpoint && typeof navigator.sendBeacon === "function") {
      const payload = JSON.stringify({ event, props: safeProps, path: publicPath(window.location.pathname) });
      navigator.sendBeacon(endpoint, new Blob([payload], { type: "application/json" }));
    } else if (!endpoint && !analyticsWindow.plausible && !analyticsWindow.gtag && !analyticsWindow.posthog
      && !["cta_click", "demo_step", "signup_started"].includes(event)) {
      void fetch("/api/v1/usage", {
        method: "POST", keepalive: true, referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event, props: safeProps }),
      }).catch(() => {});
    }
  } catch {
    // Analytics must never block or throw during user navigation or form submission.
  }
}
