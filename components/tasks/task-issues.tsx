"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, CircleDot, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type Issue = { id: string; repository: string; number: number; title: string; url: string; state: string; completed: boolean };
const path = "/api/v1/integrations/github/task-issues";

export function TaskIssues({ taskId, canWrite, suggest }: { taskId: string; canWrite: boolean; suggest?: () => void }) {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(path + "?taskId=" + encodeURIComponent(taskId), { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (controller.signal.aborted) return;
        setIssues(data.issues);
        if (data.unavailable) setError("Some GitHub issues could not be checked.");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setIssues([]);
          setError("Could not load GitHub issues.");
        }
      });
    return () => controller.abort();
  }, [refresh, taskId]);

  async function change(linkId?: string) {
    if (busy || (linkId && !window.confirm("Remove this link? The GitHub issue will remain unchanged."))) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(path, {
        method: linkId ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(linkId ? { taskId, linkId } : { taskId, url }),
      });
      if (!response.ok) {
        setError((await response.json()).error);
        return;
      }
      setUrl("");
      if (!linkId) setFormOpen(false);
      setRefresh((n) => n + 1);
    } catch {
      setError("Could not change this issue link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-2.5" aria-label="GitHub issues">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <CircleDot className="size-3.5" aria-hidden="true" />
          <span>GitHub issues</span>
          {issues.length > 0 && (
            <span className="rounded-full bg-muted px-1.5 py-0 text-[11px] font-medium tabular-nums text-foreground">
              {issues.length}
            </span>
          )}
        </h3>
        {canWrite && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setFormOpen((current) => !current)}
          >
            {formOpen ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
            {formOpen ? "Close" : "Link issue"}
          </Button>
        )}
      </div>

      {issues.length > 0 ? (
        <div className="space-y-1.5">
          {issues.map((issue) => (
            <div
              key={issue.id}
              className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background/80 px-3 py-2 transition-colors hover:border-primary/35 hover:bg-muted/40"
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground" aria-hidden="true">
                  <CircleDot className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {issue.repository} #{issue.number}
                    </span>
                    <Badge
                      variant={issue.state === "closed" ? "success" : "secondary"}
                      className="px-1.5 py-0 text-[11px] capitalize"
                    >
                      {issue.state}
                    </Badge>
                  </div>
                  <a
                    href={issue.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-0.5 inline-flex max-w-full items-center gap-1 break-words rounded-sm text-sm font-medium text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <span>{issue.title}</span>
                    <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </a>
                  {issue.completed && suggest && (
                    <div className="mt-1.5">
                      <Button variant="outline" size="xs" onClick={suggest}>
                        Mark task complete
                      </Button>
                    </div>
                  )}
                </div>
              </div>
              {canWrite && (
                <Button
                  variant="ghost"
                  size="xs"
                  disabled={busy}
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={() => void change(issue.id)}
                >
                  Unlink
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : (
        !formOpen && (
          <p className="rounded-lg border border-dashed border-border/80 px-3 py-2.5 text-xs text-muted-foreground">
            No linked GitHub issues.
          </p>
        )
      )}

      {canWrite && formOpen && (
        <form
          className="flex flex-wrap gap-2 rounded-lg border border-border bg-muted/25 p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void change();
          }}
        >
          <Input
            type="url"
            required
            maxLength={512}
            className="h-8 min-w-0 flex-[1_1_14rem] bg-background text-xs"
            placeholder="Paste a GitHub issue URL…"
            aria-label="GitHub issue URL"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <Button type="submit" size="sm" className="h-8 text-xs" disabled={!url.trim() || busy}>
            Link
          </Button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}{" "}
          <button type="button" className="underline" onClick={() => { setError(""); setRefresh((n) => n + 1); }}>
            Refresh
          </button>
        </p>
      )}
    </section>
  );
}
