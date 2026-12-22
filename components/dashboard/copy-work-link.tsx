"use client";

import { useEffect, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyWorkLink({ kind, id }: { kind: "task" | "decision"; id: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  async function copy() {
    const url = new URL(`/dashboard/${kind}s`, window.location.origin);
    url.searchParams.set(kind, id);
    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(true);
    } catch {
      window.prompt("Copy this link to share with teammates who have access.", url.href);
    }
  }

  return (
    <Button type="button" size="sm" variant="outline" onClick={copy} aria-live="polite">
      {copied ? <Check /> : <Link2 />}
      {copied ? "Copied" : "Copy link"}
    </Button>
  );
}
