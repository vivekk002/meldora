"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { announceContextChange } from "@/lib/context-change";
import type { WorkLinkKind } from "@/lib/work-link-context";

export function WorkContextSwitch({ kind, id }: { kind: WorkLinkKind; id: string }) {
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/v1/work/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id }), signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error(); if (!controller.signal.aborted) { announceContextChange(); window.location.reload(); } })
      .catch(() => { if (!controller.signal.aborted) setError("This item is unavailable or you no longer have access. Check the link or ask a workspace admin for access."); });
    return () => controller.abort();
  }, [kind, id, attempt]);
  return <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-6">{error ? <><h1 className="text-lg font-semibold">Unable to open this item</h1><p role="alert" className="mt-2 text-sm leading-6 text-muted-foreground">{error}</p><div className="mt-4 flex flex-wrap gap-2"><Button type="button" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Try again</Button><Button asChild variant="outline"><Link href="/dashboard">Your workspaces</Link></Button></div></> : <p role="status" className="text-sm text-muted-foreground">Opening the item&apos;s workspace and project...</p>}</div>;
}
