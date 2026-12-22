"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Issue = { id: string; repository: string; number: number; title: string; url: string; state: string; completed: boolean };
const path = "/api/v1/integrations/github/task-issues";

export function TaskIssues({ taskId, canWrite, suggest }: { taskId: string; canWrite: boolean; suggest?: () => void }) {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(path + "?taskId=" + encodeURIComponent(taskId), { signal: controller.signal, cache: "no-store" }).then(async res => {
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (controller.signal.aborted) return;
      setIssues(data.issues);
      if (data.unavailable) setError("Some GitHub issues could not be checked.");
    }).catch(() => { if (!controller.signal.aborted) { setIssues([]); setError("Could not load GitHub issues."); } });
    return () => controller.abort();
  }, [refresh, taskId]);

  async function change(linkId?: string) {
    if (busy || (linkId && !window.confirm("Remove this link? The GitHub issue will remain unchanged."))) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(path, { method: linkId ? "DELETE" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(linkId ? { taskId, linkId } : { taskId, url }) });
      if (!response.ok) { setError((await response.json()).error); return; }
      setUrl(""); setRefresh(n => n + 1);
    } catch { setError("Could not change this issue link."); }
    finally { setBusy(false); }
  }
  return <section className="mt-4 space-y-2 border-t pt-4 text-sm">
    <h3 className="font-medium">GitHub issues</h3>
    {issues.map(issue => <div key={issue.id} className="space-y-1 rounded-md border p-3">
      <a href={issue.url} className="break-words text-primary underline" target="_blank" rel="noreferrer">{issue.repository} #{issue.number} · {issue.title}</a>
      <div className="flex flex-wrap items-center gap-2"><span className="capitalize">{issue.state}</span>
        {canWrite && <Button variant="ghost" size="sm" disabled={busy} onClick={() => void change(issue.id)}>Unlink</Button>}
      </div>
      {issue.completed && suggest && <Button variant="outline" size="sm" onClick={suggest}>Review completed status</Button>}
    </div>)}
    {canWrite && <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); void change(); }}>
      <Input type="url" required maxLength={512} className="min-w-0 flex-[1_1_14rem]" placeholder="Paste a GitHub issue URL" aria-label="GitHub issue URL" value={url} onChange={e => setUrl(e.target.value)} />
      <Button variant="outline" disabled={!url.trim() || busy}>Link issue</Button>
    </form>}
    {error && <p role="alert">{error} <button className="underline" onClick={() => { setError(""); setRefresh(n => n + 1); }}>Refresh</button></p>}
  </section>;
}
