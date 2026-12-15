"use client";

import { useAuth, useReverification, useUser } from "@clerk/nextjs";
import type { SessionWithActivitiesResource } from "@clerk/nextjs/types";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function SessionSettings() {
  const { user } = useUser();
  const { sessionId } = useAuth();
  const [sessions, setSessions] = useState<SessionWithActivitiesResource[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState<SessionWithActivitiesResource | null>(null);
  const revokeSession = useReverification(async (session: SessionWithActivitiesResource) => session.revoke());
  async function load() {
    if (!user) return;
    setBusy(true); setMessage("");
    try { setSessions((await user.getSessions()).filter((session) => session.status === "active")); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not load sessions."); }
    finally { setBusy(false); }
  }
  async function revoke(session: SessionWithActivitiesResource) {
    setBusy(true); setMessage("");
    try { await revokeSession(session); setSessions((current) => current?.filter((item) => item.id !== session.id) ?? null); setTarget(null); setMessage("Session signed out."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not sign out that session."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6">
    <h2 className="text-lg font-semibold">Active sessions</h2>
    <Button type="button" variant="outline" disabled={busy} onClick={() => void load()}>{sessions ? "Refresh sessions" : "Show sessions"}</Button>
    {sessions && <ul className="space-y-3">{sessions.map((session) => <li key={session.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>{session.latestActivity?.browserName || "Browser"} · {session.latestActivity?.deviceType || "Device"}{session.id === sessionId ? " (current session)" : ""}</span>
      {session.id !== sessionId && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setMessage(""); setTarget(session); }}>Sign out</Button>}
    </li>)}</ul>}
    {sessions?.length === 0 && <p className="text-sm text-muted-foreground">No active sessions found.</p>}
    {message && !target && <p role="status" className="text-sm">{message}</p>}
    <Dialog open={!!target} onOpenChange={(open) => { if (!open && !busy) setTarget(null); }}>
      <DialogContent><DialogHeader><DialogTitle>Sign out this session?</DialogTitle><DialogDescription>This device will need to sign in again.</DialogDescription></DialogHeader>
        {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
        <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setTarget(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={() => { if (target) void revoke(target); }}>Sign out session</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </section>;
}
