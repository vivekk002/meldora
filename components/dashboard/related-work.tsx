"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LinkedRecordRow } from "./linked-record-row";

type Related = {
  unavailable: boolean;
  decisions: { id: string; title: string; status: string }[];
  pulls: { id: string; repository: string; title: string; number: number; state: string; syncedAt: string; href: string; url: string }[];
};

type Props = { kind: "task" | "decision"; id: string; suggest?: () => void; onLinked?: () => void };

export function RelatedWork({ kind, id, onLinked, suggest }: Props) {
  const [attempt, setAttempt] = useState(0);
  return <RelatedResults key={kind + id + ":" + attempt} kind={kind} id={id} onLinked={onLinked} suggest={suggest} retry={() => setAttempt(attempt + 1)} />;
}

function RelatedResults({ kind, id, retry, onLinked, suggest }: Props & { retry: () => void }) {
  const [data, setData] = useState<Related | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/v1/work/related?${new URLSearchParams({ kind, id })}`, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (controller.signal.aborted) return;
        setData(result);
        if (result.pulls.length) onLinked?.();
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [kind, id, onLinked]);
  return <section className="space-y-2 border-t pt-4 text-sm">
    <h3 className="font-medium">{kind === "task" ? "Decisions and pull requests" : "Pull requests"}</h3>
    {!data && !error && <p role="status" className="text-muted-foreground">Checking linked work…</p>}
    {data?.decisions.map(d => <LinkedRecordRow key={d.id} kind="decision" title={d.title || "Untitled draft"} status={d.status} href={`/dashboard/decisions?decision=${encodeURIComponent(d.id)}`} />)}
    {data?.pulls.map(p => <div className="space-y-1 rounded-lg border p-3" key={p.id}>
      <Link href={p.href} className="block break-words font-medium hover:underline">{p.repository} #{p.number} · {p.title}</Link>
      <p className="text-xs text-muted-foreground">Recorded {p.state} on {new Date(p.syncedAt).toLocaleDateString()} · <a href={p.url} target="_blank" rel="noopener noreferrer" className="underline">Open on GitHub</a></p>
    </div>)}
    {suggest && data?.pulls.some(p => p.state === "merged") && <div className="space-y-2 rounded-md bg-muted p-3">
      <p>A linked pull request was recorded as merged. Is the task complete?</p>
      <Button variant="outline" size="sm" onClick={suggest}>Review status change</Button>
    </div>}
    {error || data?.unavailable ? <p role="alert">Could not load all links. <Button size="sm" variant="link" onClick={retry}>Retry</Button></p> :
      data && !data.pulls.length && <p className="text-xs text-muted-foreground">No accessible pull requests. <Link href="/dashboard/github" className="underline">Open GitHub integration</Link></p>}
  </section>;
}
