"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, GitPullRequest, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (controller.signal.aborted) return;
        setData(result);
        if (result.pulls.length) onLinked?.();
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [kind, id, onLinked]);

  const totalCount = data ? data.decisions.length + data.pulls.length : 0;
  const heading = kind === "task" ? "Decisions & PRs" : "Pull requests";

  return (
    <section className="space-y-2.5" aria-label={heading}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {kind === "task" ? <Layers className="size-3.5" aria-hidden="true" /> : <GitPullRequest className="size-3.5" aria-hidden="true" />}
          <span>{heading}</span>
          {totalCount > 0 && (
            <span className="rounded-full bg-muted px-1.5 py-0 text-[11px] font-medium tabular-nums text-foreground">
              {totalCount}
            </span>
          )}
        </h3>
        {data && !data.pulls.length && (
          <Link href="/dashboard/github" className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-primary hover:underline">
            GitHub
          </Link>
        )}
      </div>

      {!data && !error && (
        <p role="status" className="text-xs text-muted-foreground">Checking linked work…</p>
      )}

      {totalCount > 0 && (
        <div className="space-y-1.5">
          {data?.decisions.map((d) => (
            <LinkedRecordRow
              key={d.id}
              compact
              kind="decision"
              title={d.title || "Untitled draft"}
              status={d.status}
              href={`/dashboard/decisions?decision=${encodeURIComponent(d.id)}`}
            />
          ))}
          {data?.pulls.map((p) => (
            <div
              key={p.id}
              className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background/80 px-3 py-2 transition-colors hover:border-primary/35 hover:bg-muted/40"
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground" aria-hidden="true">
                  <GitPullRequest className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {p.repository} #{p.number}
                    </span>
                    <Badge
                      variant={p.state === "merged" ? "success" : p.state === "open" ? "secondary" : "outline"}
                      className="px-1.5 py-0 text-[11px] capitalize"
                    >
                      {p.state}
                    </Badge>
                  </div>
                  <Link
                    href={p.href}
                    className="mt-0.5 inline-flex max-w-full items-center gap-1 break-words rounded-sm text-sm font-medium text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <span>{p.title}</span>
                    <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Synced {new Date(p.syncedAt).toLocaleDateString()} ·{" "}
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
                      Open on GitHub
                    </a>
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {suggest && data?.pulls.some((p) => p.state === "merged") && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-accent/55 px-3 py-2 text-xs">
          <p className="text-foreground">A linked pull request was merged. Mark this task complete?</p>
          <Button variant="outline" size="xs" className="bg-background" onClick={suggest}>
            Mark complete
          </Button>
        </div>
      )}

      {error || data?.unavailable ? (
        <p role="alert" className="text-xs text-destructive">
          Could not load all links.{" "}
          <button type="button" className="underline" onClick={retry}>
            Retry
          </button>
        </p>
      ) : (
        data &&
        totalCount === 0 && (
          <p className="rounded-lg border border-dashed border-border/80 px-3 py-2.5 text-xs text-muted-foreground">
            No linked decisions or pull requests.
          </p>
        )
      )}
    </section>
  );
}
