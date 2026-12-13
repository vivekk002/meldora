"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";

export type Attachment = { id: string; title: string; kind: "document" | "task" | "decision" };
type Option = Omit<Attachment, "kind">;
export function DocumentPicker({ channelId, open, onClose, onSelect }: { channelId: string | null; open: boolean; onClose: () => void; onSelect: (item: Attachment) => void }) {
  const [kind, setKind] = useState<Attachment["kind"]>("document");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [options, setOptions] = useState<Option[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open || !channelId) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ kind, q: query, page: String(page) });
    fetch(`/api/v1/channels/${encodeURIComponent(channelId)}/documents?${params}`, { signal: controller.signal }).then(async (response) => { if (!response.ok) throw new Error(); const data = await response.json(); if (!controller.signal.aborted) { setOptions(data.items); setHasMore(data.hasMore); setError(""); } }).catch(() => { if (!controller.signal.aborted) setError("Could not load project items."); });
    return () => controller.abort();
  }, [open, channelId, kind, query, page]);
  return <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}><DialogContent><DialogTitle>Share project work</DialogTitle><DialogDescription className="mt-2 text-sm text-muted-foreground">Choose a document, task or decision from this project.</DialogDescription><label htmlFor="chat-item-type" className="mt-4 block text-sm">Type</label><select id="chat-item-type" value={kind} onChange={(event) => { setKind(event.target.value as Attachment["kind"]); setPage(0); setOptions([]); }} className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"><option value="document">Documents</option><option value="task">Tasks</option><option value="decision">Decisions</option></select><label htmlFor="chat-document-search" className="mt-4 block text-sm">Search by title</label><input id="chat-document-search" className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Search by title" />{error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}<ul className="mt-3 max-h-60 divide-y overflow-y-auto">{options.map((option) => <li key={option.id}><button type="button" onClick={() => { onSelect({ ...option, kind }); onClose(); }} className="w-full px-2 py-3 text-left text-sm hover:bg-muted">{option.title || "Untitled item"}</button></li>)}</ul>{!error && options.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No matching items.</p>}<DialogFooter><Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={!hasMore} onClick={() => setPage(page + 1)}>Next</Button><Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button></DialogFooter></DialogContent></Dialog>;
}
