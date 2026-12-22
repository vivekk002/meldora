"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

// Keep dashboard navigation from fetching every visible destination during sign-in.
export default function IntentLink({ onMouseEnter, onFocus, prefetch, ...props }: ComponentProps<typeof Link>) {
  const [interested, setInterested] = useState(false);
  return <Link
    {...props}
    prefetch={interested ? prefetch : false}
    onMouseEnter={event => { setInterested(true); onMouseEnter?.(event); }}
    onFocus={event => { setInterested(true); onFocus?.(event); }}
  />;
}
