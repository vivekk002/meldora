"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { WorkPagination } from "@/components/dashboard/work-page";

type Comment = { id: string; authorId: string; content: string; createdAt: string; author: { name: string | null } };

export function DocumentComments({ id, userId, canWrite }: { id: string; userId: string; canWrite: boolean }) {
  const [data, setData] = useState<{ items: Comment[]; more: boolean }>();
  const [page, setPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [text, setText] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const url = "/api/v1/documents/" + encodeURIComponent(id) + "/comments";
  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    async function load() {
      if (running || document.hidden) return;
      running = true;
      try {
        const response = await fetch(url + "?page=" + page, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!controller.signal.aborted) {
          setData(result);
          setLoadFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) { setData(undefined); setLoadFailed(true); }
      } finally { running = false; }
    }
    void load();
    const timer = setInterval(load, 30000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [page, url, refresh]);

  function reload(next: number) {
    setError(""); setLoadFailed(false); setData(undefined); setPage(next); setRefresh(n => n + 1);
  }
  async function submit(commentId?: string) {
    if (busy || (commentId && !window.confirm("Delete your comment?"))) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(url, { method: commentId ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(commentId ? { commentId } : { content: text }) });
      if (!response.ok) throw new Error();
      if (!commentId) setText("");
      reload(commentId ? page : 0);
    } catch { setError("Could not save this change. Check your access and try again."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4 rounded-xl border bg-card p-4 text-sm sm:p-5" aria-label="Document discussion">
    <div className="flex items-center justify-between"><h2 className="font-semibold">Discussion</h2>
      <Button size="sm" variant="ghost" onClick={() => reload(0)}>Refresh</Button></div>
    {canWrite && <form className="space-y-2" onSubmit={event => { event.preventDefault(); void submit(); }}>
      <textarea className="block w-full rounded-md border bg-background p-2" aria-label="Add a comment" placeholder="Leave feedback for the author" disabled={busy} rows={3} maxLength={4000} value={text} onChange={event => setText(event.target.value)} />
      <Button size="sm" disabled={busy || !text.trim()}>Post comment</Button>
    </form>}
    {loadFailed && <p role="alert" className="text-destructive">Could not load the discussion.</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {data && !data.items.length && <p className="text-muted-foreground">No comments on this page.</p>}
    {data?.items.map(item => <article key={item.id} className="border-t pt-3">
      <p className="break-words font-medium">{item.author.name || "Team member"}</p>
      <time className="text-xs text-muted-foreground" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
      <p className="mt-1 whitespace-pre-wrap break-words">{item.content}</p>
      {canWrite && item.authorId === userId && <Button variant="link" className="px-0 text-destructive" size="sm" disabled={busy} onClick={() => void submit(item.id)}>Delete comment</Button>}
    </article>)}
    <WorkPagination previousDisabled={page === 0} nextDisabled={!data?.more} onPrevious={() => reload(page - 1)} onNext={() => reload(page + 1)} />
  </section>;
}
