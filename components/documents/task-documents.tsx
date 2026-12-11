"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type DocumentOption = { id: string; title: string };

export function TaskDocuments({ taskId, canWrite }: { taskId: string; canWrite: boolean }) {
  const [documents, setDocuments] = useState<DocumentOption[]>([]);
  const [options, setOptions] = useState<DocumentOption[]>([]);
  const [selection, setSelection] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const response = await fetch(`/api/v1/tasks/${encodeURIComponent(taskId)}/documents`, { cache: "no-store" }); if (!response.ok) throw new Error(); setDocuments(await response.json()); setError(""); }
    catch { setError("Could not load linked documents."); }
  }, [taskId]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!canWrite) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ kind: "document", q: query, page: String(page) });
    fetch(`/api/v1/decisions/options?${params}`, { signal: controller.signal }).then(async (response) => { if (!response.ok) throw new Error(); const result = await response.json(); if (!controller.signal.aborted) { setOptions(result.items); setHasMore(result.hasMore); } }).catch(() => { if (!controller.signal.aborted) setError("Could not load documents."); });
    return () => controller.abort();
  }, [canWrite, query, page]);
  async function change(documentId: string, method: "POST" | "DELETE") {
    setBusy(true); setError("");
    try { const response = await fetch(`/api/v1/tasks/${encodeURIComponent(taskId)}/documents`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documentId }) }); if (!response.ok) throw new Error(); setSelection(""); await load(); }
    catch { setError("Could not update document links. Please try again."); }
    finally { setBusy(false); }
  }
  return <section className="mt-4 space-y-3 border-t pt-4" aria-label="Task documents"><h3 className="text-sm font-medium">Related documents</h3>{documents.length ? <ul className="space-y-2">{documents.map((document) => <li key={document.id} className="flex items-center justify-between gap-3 text-sm"><Link className="break-words text-primary underline underline-offset-4" href={`/dashboard/documents/${encodeURIComponent(document.id)}`}>{document.title}</Link>{canWrite && <button type="button" className="text-muted-foreground underline" disabled={busy} onClick={() => void change(document.id, "DELETE")} aria-label={`Remove ${document.title} from task`}>Remove</button>}</li>)}</ul> : <p className="text-sm text-muted-foreground">No documents linked to this task.</p>}
    {canWrite && <div className="space-y-2"><label className="block text-sm" htmlFor="task-document-search">Find a document</label><input id="task-document-search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Search document titles" className="w-full rounded-md border bg-background px-3 py-2 text-sm" /><div className="flex gap-2"><select aria-label="Document to attach" value={selection} onChange={(event) => setSelection(event.target.value)} className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm"><option value="">Select a document</option>{options.filter((option) => !documents.some((item) => item.id === option.id)).map((option) => <option key={option.id} value={option.id}>{option.title || "Untitled"}</option>)}</select><Button size="sm" variant="outline" disabled={!selection || busy} onClick={() => void change(selection, "POST")}>Attach</Button></div><div className="flex gap-2"><Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" variant="ghost" disabled={!hasMore} onClick={() => setPage(page + 1)}>Next</Button></div></div>}
    {error && <p role="alert" className="text-sm text-destructive">{error} <button type="button" className="underline" onClick={() => void load()}>Retry</button></p>}
  </section>;
}
