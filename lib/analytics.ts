"use client";

export type FunnelEventMap = {
  cta_click: { location: string; path: string };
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
      if (typeof value === "string") safeProps[key] = value.slice(0, 120);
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
      const payload = JSON.stringify({ event, props: safeProps, path: window.location.pathname });
      navigator.sendBeacon(endpoint, new Blob([payload], { type: "application/json" }));
    }
  } catch {
    // Analytics must never block or throw during user navigation or form submission.
  }
}
