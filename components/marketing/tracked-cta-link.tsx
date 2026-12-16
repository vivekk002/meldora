"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { trackFunnelEvent } from "@/lib/analytics";

export function TrackedCtaLink({
  location,
  onClick,
  href,
  ...props
}: ComponentProps<typeof Link> & { location: string }) {
  return (
    <Link
      href={href}
      {...props}
      onClick={(event) => {
        trackFunnelEvent("cta_click", {
          location,
          path: typeof window === "undefined" ? String(href) : window.location.pathname,
        });
        onClick?.(event);
      }}
    />
  );
}
