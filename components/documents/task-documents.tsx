"use client";

import { useCallback, useEffect, useState } from "react";
import { FileText, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { LinkedRecordRow } from "@/components/dashboard/linked-record-row";

type DocumentOption = { id: string; title: string };

export function TaskDocuments({
  taskId,
  workspaceId,
  canWrite,
  onCountChange,
}: {
  taskId: string;
  workspaceId?: string;
  canWrite: boolean;
  onCountChange?: (count: number) => void;
}) {
  const [documents, setDocuments] = useState<DocumentOption[]>([]);
  const [options, setOptions] = useState<DocumentOption[]>([]);
  const [mode, setMode] = useState<"none" | "attach" | "create">("none");
  const [newTitle, setNewTitle] = useState("");
  const [selection, setSelection] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/v1/tasks/${encodeURIComponent(taskId)}/documents`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const rows = (await response.json()) as DocumentOption[];
      setDocuments(rows);
      onCountChange?.(rows.length);
      setError("");
    } catch {
      setError("Could not load linked documents.");
    }
  }, [taskId, onCountChange]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!canWrite || mode !== "attach") return;
    const controller = new AbortController();
    const params = new URLSearchParams({ kind: "document", q: query, page: String(page) });
    fetch(`/api/v1/decisions/options?${params}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!controller.signal.aborted) {
          setOptions(result.items);
          setHasMore(result.hasMore);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load documents.");
      });
    return () => controller.abort();
  }, [canWrite, mode, query, page]);

  async function change(documentId: string, method: "POST" | "DELETE") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/tasks/${encodeURIComponent(taskId)}/documents`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId }),
      });
      if (!response.ok) throw new Error();
      setSelection("");
      if (method === "POST") setMode("none");
      await load();
    } catch {
      setError("Could not update document links. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function createAndAttach() {
    if (!workspaceId || !newTitle.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const createRes = await fetch("/api/v1/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim(), workspaceId }),
      });
      const created = await createRes.json().catch(() => ({}));
      if (!createRes.ok || !created.id) throw new Error(created.error || "Could not create document.");
      const attachRes = await fetch(`/api/v1/tasks/${encodeURIComponent(taskId)}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: created.id }),
      });
      if (!attachRes.ok) throw new Error("Document created, but could not link it to this task.");
      setNewTitle("");
      setMode("none");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create document.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-2.5" aria-label="Task documents">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <FileText className="size-3.5" aria-hidden="true" />
          <span>Documents</span>
          {documents.length > 0 && (
            <span className="rounded-full bg-muted px-1.5 py-0 text-[11px] font-medium tabular-nums text-foreground">
              {documents.length}
            </span>
          )}
        </h3>
        {canWrite && (
          <div className="flex items-center gap-1">
            {workspaceId && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setMode((current) => (current === "create" ? "none" : "create"))}
              >
                {mode === "create" ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
                New doc
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setMode((current) => (current === "attach" ? "none" : "attach"))}
            >
              {mode === "attach" ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
              Attach
            </Button>
          </div>
        )}
      </div>

      {documents.length > 0 ? (
        <ul className="space-y-1.5">
          {documents.map((document) => (
            <li key={document.id}>
              <LinkedRecordRow
                compact
                kind="document"
                title={document.title}
                href={`/dashboard/documents/${encodeURIComponent(document.id)}`}
                action={
                  canWrite && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={busy}
                      onClick={() => void change(document.id, "DELETE")}
                      aria-label={`Remove ${document.title} from task`}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      Remove
                    </Button>
                  )
                }
              />
            </li>
          ))}
        </ul>
      ) : (
        mode === "none" && (
          <p className="rounded-lg border border-dashed border-border/80 px-3 py-2.5 text-xs text-muted-foreground">
            No linked documents.
          </p>
        )
      )}

      {canWrite && mode === "create" && workspaceId && (
        <form
          className="flex flex-wrap gap-2 rounded-lg border border-border bg-muted/25 p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void createAndAttach();
          }}
        >
          <Input
            aria-label="New document title"
            value={newTitle}
            maxLength={200}
            onChange={(event) => setNewTitle(event.target.value)}
            placeholder="Document title…"
            className="h-8 min-w-0 flex-[1_1_14rem] bg-background text-xs"
          />
          <Button type="submit" size="sm" className="h-8 text-xs" disabled={!newTitle.trim() || busy}>
            {busy ? "Creating…" : "Create & link"}
          </Button>
        </form>
      )}

      {canWrite && mode === "attach" && (
        <div className="space-y-2 rounded-lg border border-border bg-muted/25 p-3">
          <Input
            id="task-document-search"
            aria-label="Search document titles"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
            placeholder="Search document titles…"
            className="h-8 bg-background text-xs"
          />
          <div className="flex gap-2">
            <NativeSelect
              aria-label="Document to attach"
              value={selection}
              onChange={(event) => setSelection(event.target.value)}
              wrapperClassName="min-w-0 flex-1"
              className="h-8 bg-background text-xs"
            >
              <option value="">Select a document</option>
              {options
                .filter((option) => !documents.some((item) => item.id === option.id))
                .map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.title || "Untitled"}
                  </option>
                ))}
            </NativeSelect>
            <Button size="sm" className="h-8 text-xs" disabled={!selection || busy} onClick={() => void change(selection, "POST")}>
              Attach
            </Button>
          </div>
          {(page > 0 || hasMore) && (
            <div className="flex justify-end gap-1">
              <Button size="xs" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Button size="xs" variant="ghost" disabled={!hasMore} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </div>
          )}
        </div>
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
