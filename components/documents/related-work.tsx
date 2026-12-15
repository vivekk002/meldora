"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { LinkedRecordRow } from "@/components/dashboard/linked-record-row";

type Item = { id: string; title: string; status?: string };
export function RelatedWork({ documentId, tasks, decisions, canWrite }: { documentId: string; tasks: Item[]; decisions: Item[]; canWrite: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<"task" | "decision">("task");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [options, setOptions] = useState<Item[]>([]);
  const [selected, setSelected] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!canWrite) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ kind: kind === "decision" ? "linkable-decision" : kind, q: query, page: String(page) });
    fetch(`/api/v1/decisions/options?${params}`, { signal: controller.signal }).then(async (response) => { if (!response.ok) throw new Error(); const data = await response.json(); if (!controller.signal.aborted) { setOptions(data.items); setHasMore(data.hasMore); } }).catch(() => { if (!controller.signal.aborted) setError("Could not load workspace items."); });
    return () => controller.abort();
  }, [canWrite, kind, query, page]);
  async function change(itemId: string, itemKind: "task" | "decision", method: "POST" | "DELETE") {
    setBusy(true); setError("");
    try {
      const url = itemKind === "task" ? `/api/v1/tasks/${encodeURIComponent(itemId)}/documents` : `/api/v1/documents/${encodeURIComponent(documentId)}/decisions`;
      const body = itemKind === "task" ? { documentId } : { decisionId: itemId };
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "Could not update the link.");
      setSelected(""); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update the link."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6" aria-label="Related work"><div className="border-b border-border pb-4"><h2 className="text-lg font-semibold">Related work</h2><p className="mt-1 text-sm text-muted-foreground">Connect this document to tasks and decisions in this workspace.</p></div>
    {tasks.length + decisions.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No linked work yet.</p> : <ul className="space-y-2">{tasks.map((task) => <li key={`task-${task.id}`}><LinkedRecordRow kind="task" title={task.title} status={task.status} href={`/dashboard/tasks?task=${encodeURIComponent(task.id)}`} action={canWrite && <Button type="button" variant="ghost" size="xs" disabled={busy} onClick={() => void change(task.id, "task", "DELETE")} aria-label={`Remove ${task.title} link`}>Remove</Button>} /></li>)}{decisions.map((decision) => <li key={`decision-${decision.id}`}><LinkedRecordRow kind="decision" title={decision.title} status={decision.status} href={`/dashboard/decisions?decision=${encodeURIComponent(decision.id)}`} action={canWrite && decision.status !== "SUPERSEDED" && <Button type="button" variant="ghost" size="xs" disabled={busy} onClick={() => void change(decision.id, "decision", "DELETE")} aria-label={`Remove ${decision.title || "Untitled decision"} link`}>Remove</Button>} /></li>)}</ul>}
    {canWrite && <div className="max-w-xl space-y-2.5 rounded-lg border border-border bg-muted/30 p-4"><div className="flex flex-wrap gap-3"><label className="text-sm font-medium">Link type<NativeSelect value={kind} onChange={(event) => { setKind(event.target.value as "task" | "decision"); setPage(0); setSelected(""); }} wrapperClassName="mt-1"><option value="task">Task</option><option value="decision">Decision</option></NativeSelect></label><label className="min-w-44 flex-1 text-sm font-medium">Search<Input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} className="mt-1" placeholder="Search titles" /></label></div><div className="flex gap-2"><NativeSelect aria-label="Related work to attach" value={selected} onChange={(event) => setSelected(event.target.value)} wrapperClassName="min-w-0 flex-1"><option value="">Select {kind === "task" ? "a task" : "a decision"}</option>{options.filter((item) => !(kind === "task" ? tasks : decisions).some((existing) => existing.id === item.id)).map((item) => <option key={item.id} value={item.id}>{item.title || "Untitled"}</option>)}</NativeSelect><Button variant="outline" size="sm" disabled={!selected || busy} onClick={() => void change(selected, kind, "POST")}>Attach</Button></div>{(page > 0 || hasMore) && <div className="flex gap-2"><Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" variant="ghost" disabled={!hasMore} onClick={() => setPage(page + 1)}>Next</Button></div>}</div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="border-t border-border pt-3"><Link href="/dashboard/timeline" className="inline-block text-sm font-medium text-primary underline-offset-4 hover:underline">View workspace timeline</Link></div>
  </section>;
}
