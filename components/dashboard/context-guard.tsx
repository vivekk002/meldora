"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { announceContextChange, CONTEXT_EVENT_KEY } from "@/lib/context-change";

type Props = { workspaceId?: string; projectId?: string; permission: "view_work" | "view_chat" };
export function ContextGuard({ workspaceId, projectId, permission }: Props) {
  const [stale, setStale] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const sequence = useRef(0);
  const check = useCallback(async () => {
    if (!workspaceId) return;
    const version = ++sequence.current;
    try {
      const response = await fetch("/api/v1/context", { cache: "no-store" });
      if (!response.ok) return;
      const current = await response.json();
      if (version === sequence.current) setStale(current.workspaceId !== workspaceId || (permission === "view_chat" ? current.chatProjectId : current.workProjectId) !== (projectId ?? null));
    } catch { /* A temporary network error should not discard work. */ }
  }, [workspaceId, projectId, permission]);
  useEffect(() => {
    const currentSequence = sequence;
    const onFocus = () => void check();
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    const onStorage = (event: StorageEvent) => { if (event.key === CONTEXT_EVENT_KEY) void check(); };
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    return () => { currentSequence.current++; window.removeEventListener("focus", onFocus); window.removeEventListener("storage", onStorage); document.removeEventListener("visibilitychange", onVisible); };
  }, [check]);
  async function restore() {
    sequence.current++; setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/context", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId, projectId: projectId ?? null, permission }) });
      if (!response.ok) throw new Error();
      announceContextChange(); setStale(false);
    } catch { setError("This workspace or project is no longer available. Return to your workspaces to continue."); }
    finally { setBusy(false); }
  }
  return <Dialog open={stale} onOpenChange={() => {}}><DialogContent><DialogHeader><DialogTitle>Workspace changed in another tab</DialogTitle><DialogDescription>Restore this tab&apos;s workspace and project before continuing. Your unsaved work on this page will stay here.</DialogDescription></DialogHeader>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<DialogFooter>{error && <Button type="button" variant="outline" onClick={() => { if (window.dispatchEvent(new Event("meldora:before-context-change", { cancelable: true }))) window.location.assign("/dashboard"); }}>Your workspaces</Button>}<Button type="button" onClick={() => void restore()} disabled={busy}>{busy ? "Restoring..." : "Restore this tab"}</Button></DialogFooter></DialogContent></Dialog>;
}
