"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { compareDecisions } from "@/lib/decision-history";

type Revision = { id: string; action: string; createdAt: string; actor: { name: string | null } };
const actions: Record<string, string> = {
  CREATED: "created", UPDATED: "updated", STATUS_DECIDED: "decided", STATUS_SUPERSEDED: "superseded", REVIEWED: "reviewed",
};

export function RevisionHistory({ id, revisions }: { id: string; revisions: Revision[] }) {
  const [from, setFrom] = useState(revisions[1]?.id ?? "");
  const [to, setTo] = useState(revisions[0]?.id ?? "");
  const [changes, setChanges] = useState<ReturnType<typeof compareDecisions> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function compare() {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch(`/api/v1/decisions/${encodeURIComponent(id)}/compare?${new URLSearchParams({ from, to })}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      setChanges((await response.json()).changes);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  const label = (r: Revision) => `${new Date(r.createdAt).toLocaleString()} · ${r.actor.name || "Team member"} · ${actions[r.action] ?? "updated"}`;
  return <section className="space-y-3 border-t pt-4 text-sm">
    <h3 className="font-medium">History</h3>
    {revisions.length > 1 && <>
      <div className="flex flex-wrap items-end gap-2">
        {(["From", "To"] as const).map(side => <label key={side} className="min-w-0 flex-[1_1_12rem] text-xs text-muted-foreground">{side}
          <select disabled={busy} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-foreground" value={side === "From" ? from : to}
            onChange={event => { (side === "From" ? setFrom : setTo)(event.target.value); setChanges(null); setError(false); }}>
            {revisions.map(r => <option key={r.id} value={r.id}>{label(r)}</option>)}
          </select>
        </label>)}
        <Button variant="outline" onClick={compare} disabled={busy || from === to}>{busy ? "Comparing…" : "Compare"}</Button>
      </div>
      {error && <p role="alert">Could not compare these revisions. Reload the decision and try again.</p>}
      {changes?.length === 0 && <p role="status">No changes to the displayed fields.</p>}
      {changes?.map(change => <div key={change.field} className="space-y-1">
        <h4 className="font-medium">{change.field}</h4>
        <div className="grid gap-2 sm:grid-cols-2">
          {[change.previous, change.current].map((value, i) => <div key={i} className="min-w-0 rounded-md border bg-muted/30 p-3">
            <p className="mb-1 text-xs text-muted-foreground">{i ? "To" : "From"}</p>
            <p className="whitespace-pre-wrap break-words">{value || "Not set"}</p>
          </div>)}
        </div>
      </div>)}
    </>}
    <ol className="max-h-48 space-y-1 overflow-y-auto text-xs text-muted-foreground">
      {revisions.map(r => <li key={r.id}>{label(r)}</li>)}
    </ol>
  </section>;
}
