"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LinkedRecordRow } from "@/components/dashboard/linked-record-row";

type DecisionSummary = { id: string; title: string; status: string };

export function TaskDecisions({
  taskId,
  taskTitle,
  canCreate,
  onCountChange,
}: {
  taskId: string;
  taskTitle: string;
  canCreate: boolean;
  onCountChange?: (count: number) => void;
}) {
  const router = useRouter();
  const [decisions, setDecisions] = useState<DecisionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/v1/work/related?${new URLSearchParams({ kind: "task", id: taskId })}`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      const items = (data.decisions ?? []) as DecisionSummary[];
      setDecisions(items);
      onCountChange?.(items.length);
      setError("");
    } catch {
      setError("Could not load linked decisions.");
    } finally {
      setLoading(false);
    }
  }, [taskId, onCountChange]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createDecision() {
    if (!title.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/decisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          links: [{ type: "EXPLAINS_TASK", targetId: taskId }],
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Could not create decision.");
      setTitle("");
      setFormOpen(false);
      await load();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create decision.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-2.5" aria-label="Task decisions">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <BookOpenCheck className="size-3.5" aria-hidden="true" />
          <span>Decisions</span>
          {decisions.length > 0 && (
            <span className="rounded-full bg-muted px-1.5 py-0 text-[11px] font-medium tabular-nums text-foreground">
              {decisions.length}
            </span>
          )}
        </h3>
        {canCreate && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              if (!formOpen && !title) setTitle(`Decision for: ${taskTitle}`.slice(0, 180));
              setFormOpen((current) => !current);
            }}
          >
            {formOpen ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
            {formOpen ? "Close" : "Log decision"}
          </Button>
        )}
      </div>

      {loading ? (
        <p role="status" className="text-xs text-muted-foreground">Checking decisions…</p>
      ) : decisions.length > 0 ? (
        <ul className="space-y-1.5">
          {decisions.map((decision) => (
            <li key={decision.id}>
              <LinkedRecordRow
                compact
                kind="decision"
                title={decision.title || "Untitled draft"}
                status={decision.status}
                href={`/dashboard/decisions?decision=${encodeURIComponent(decision.id)}`}
              />
            </li>
          ))}
        </ul>
      ) : (
        !formOpen && (
          <p className="rounded-lg border border-dashed border-border/80 px-3 py-2.5 text-xs text-muted-foreground">
            No decisions logged for this task.
          </p>
        )
      )}

      {canCreate && formOpen && (
        <form
          className="flex flex-wrap gap-2 rounded-lg border border-border bg-muted/25 p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void createDecision();
          }}
        >
          <Input
            aria-label="Decision title"
            value={title}
            maxLength={200}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Summarize the decision…"
            className="h-8 min-w-0 flex-[1_1_14rem] bg-background text-xs"
          />
          <Button type="submit" size="sm" className="h-8 text-xs" disabled={!title.trim() || busy}>
            {busy ? "Creating…" : "Create draft"}
          </Button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}{" "}
          <button type="button" className="underline" onClick={() => void load()}>
            Retry
          </button>
        </p>
      )}
    </section>
  );
}
