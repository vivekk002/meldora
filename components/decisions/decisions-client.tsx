"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { useSearchParams } from "next/navigation";
import { ImportDecision } from "./import-decision";
import type { ImportedDecision } from "@/lib/decision-markdown";
import { RevisionHistory } from "./revision-history";
import { reviewLabel, reviewWindow } from "@/lib/decision-reviews";
import { RelatedWork } from "@/components/dashboard/related-work";
import { CopyWorkLink } from "@/components/dashboard/copy-work-link";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BookOpenCheck, Eye, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WorkPage, WorkPageHeader, WorkPagination } from "@/components/dashboard/work-page";
import { LinkedRecordRow } from "@/components/dashboard/linked-record-row";
import { storageExample, templatePath } from "@/lib/decision-template";
import { clearRecovery, readRecovery, storeRecovery, type DraftFields } from "@/lib/decision-recovery";
import { trackLinkedDecision, trackFunnelEvent } from "@/lib/analytics";

type Option = { id: string; title: string; status?: string };
type Member = { id: string; name: string | null; email: string };
type LinkItem = { type: "EXPLAINS_TASK" | "DOCUMENTED_IN"; taskId: string | null; documentId: string | null; task: Option | null; document: Option | null };
type Decision = {
  creatorId: string; id: string; title: string; status: "DRAFT" | "DECIDED" | "SUPERSEDED"; version: number;
  context: string | null; question: string | null; alternatives: string[]; outcome: string | null; rationale: string | null;
  ownerId: string | null; owner: { id: string; name: string | null } | null;
  effectiveDate: string | null; reviewDate: string | null; updatedAt: string;
  participants: { userId: string; user?: { id: string; name: string | null } }[]; links: LinkItem[]; replacement: { replacementId: string } | null;
  revisions?: { id: string; action: string; createdAt: string; actor: { name: string | null } }[];
};
type Props = { workspaceId: string; projectId: string; workspaceName: string; canWrite: boolean; currentUserId: string; members: Member[]; initialDecisionId?: string };

async function request(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: "no-store", ...init });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || "Unable to complete the request. Please try again.");
  return body;
}
const dateValue = (value: string | null) => value?.slice(0, 10) || "";

type EditorHandle = { discardRecovery: () => void; dirty: boolean; busy: boolean; save: () => Promise<boolean> };
type Selection = { kind: "new"; draft?: ImportedDecision[] } | { kind: "open"; id: string };

function localDraft(id: string, userId: string): Decision {
  return {
    id, title: "", version: 0, status: "DRAFT", creatorId: userId, ownerId: userId, owner: null,
    participants: [], links: [], alternatives: [], effectiveDate: null, reviewDate: null,
    replacement: null, updatedAt: "", context: null, question: null, outcome: null, rationale: null,
    ...(id === ":example" ? storageExample : {}),
  };
}

function selectionId(params: Pick<URLSearchParams, "get"> | null) {
  return params?.get("decision") || (params?.get("template") === "decision" ? ":example" : params?.get("draft") === "new" ? ":new" : null);
}

function decisionPath(id: string) {
  if (id === ":example") return templatePath;
  if (id === ":new") return "/dashboard/decisions?draft=new";
  return `/dashboard/decisions?decision=${encodeURIComponent(id)}`;
}

export default function DecisionsClient(props: Props) {
  const [items, setItems] = useState<Decision[]>([]);
  const [selected, setSelected] = useState<Decision | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(Boolean(props.initialDecisionId));
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [listError, setListError] = useState("");
  const [listQuery, setListQuery] = useState("");
  const [reviews, setReviews] = useState(false);
  const [listPage, setListPage] = useState(0);
  const [openedForReading, setOpenedForReading] = useState(false);
  const [newEditId, setNewEditId] = useState<string | null>(null);
  const editor = useRef<EditorHandle>(null);
  const [pending, setPending] = useState<Selection | null>(null);
  const currentId = selectionId(useSearchParams());
  const { canWrite, currentUserId } = props;
  // A fast Back can restore the previous URL before Next commits the pushState transition.
  // Reconcile even when the rendered search parameters have not changed.
  const [historyVersion, setHistoryVersion] = useState(0);
  useEffect(() => {
    const onPop = () => setHistoryVersion(version => version + 1);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const listRequest = useRef(0);
  const detailsRef = useRef<HTMLElement>(null);
  const loadList = useCallback(async () => {
    const sequence = ++listRequest.current;
    setLoading(true); setListError("");
    try { const result = await request(`/api/v1/decisions?${new URLSearchParams({ q: listQuery, page: String(listPage), reviews: reviews ? "1" : "0" })}`); if (sequence === listRequest.current) setItems(result); }
    catch (err) { if (sequence === listRequest.current) setListError(err instanceof Error ? err.message : "Could not load decisions."); }
    finally { if (sequence === listRequest.current) setLoading(false); }
  }, [listQuery, listPage, reviews]);
  useEffect(() => { void loadList(); }, [loadList]);
  // Keep native Back/Forward navigation and shared links in sync with the editor.
  useEffect(() => {
    // Next updates useSearchParams in a transition after pushState.
    if (selectionId(new URLSearchParams(window.location.search)) !== currentId) return;
    if (currentId === (selected?.id ?? null)) return;
    if (editor.current?.busy || (editor.current?.dirty && !window.confirm("Discard unsaved changes to this decision?"))) {
      window.history.replaceState(null, "", decisionPath(selected!.id));
      return;
    }
    if (editor.current?.dirty) editor.current.discardRecovery();
    if (currentId === ":new" || currentId === ":example") {
      setBusy(false);
      if (!canWrite) {
        setError("You need permission to edit decisions. Choose a project where you can create decisions.");
        return;
      }
      setError("");
      setSelected(localDraft(currentId, currentUserId));
      setNewEditId(currentId);
      if (currentId === ":example") trackFunnelEvent("template_opened");
      return;
    }
    if (!currentId) {
      setBusy(false);
      setSelected(null);
      setNewEditId(null);
      return;
    }
    const controller = new AbortController();
    setBusy(true);
    setError("");
    request(`/api/v1/decisions/${encodeURIComponent(currentId)}`, { signal: controller.signal })
      .then((decision) => {
        if (!controller.signal.aborted) {
          setOpenedForReading(true);
          setSelected(decision);
          setNewEditId(null);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not open decision.");
        if (selected) window.history.replaceState(null, "", decisionPath(selected.id));
      })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => {
      controller.abort();
      setBusy(false);
    };
  }, [currentId, selected, historyVersion, currentUserId, canWrite]);

  async function select(next: Selection, saveFirst = false, discard = false) {
    if (busy || editor.current?.busy) return;
    if (next.kind === "open" && next.id === selected?.id) return;
    if (editor.current?.dirty && !saveFirst && !discard) {
      setPending(next);
      return;
    }
    setPending(null);
    setBusy(true);
    setError("");
    try {
      if (saveFirst && !(await editor.current?.save())) return;
      if (discard) editor.current?.discardRecovery();
      const decision: Decision = next.kind === "open"
        ? await request(`/api/v1/decisions/${encodeURIComponent(next.id)}`)
        : next.draft
          ? await request("/api/v1/decisions", { method: "POST", headers: { "Content-Type": "application/json", "x-meldora-project": props.projectId }, body: JSON.stringify(next.draft.length === 1 ? { ...next.draft[0], ownerId: props.currentUserId } : next.draft) })
          : localDraft(":new", props.currentUserId);
      setNotice(next.kind === "new" && next.draft && next.draft.length > 1 ? `Imported ${next.draft.length} drafts. The first is open below.` : "");
      if (next.kind === "new" && next.draft) { setListPage(0); setListQuery(""); setReviews(false); void loadList(); }
      window.history.pushState(null, "", decisionPath(decision.id));
      setOpenedForReading(next.kind === "open");
      setSelected(decision);
      setNewEditId(next.kind === "new" ? decision.id : null);
      if (window.matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => detailsRef.current?.scrollIntoView({ block: "start" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open decision.");
    } finally { setBusy(false); }
  }

  async function reload(id: string) {
    if (editor.current?.dirty && !window.confirm("Discard your unsaved changes and load the latest version?")) return;
    editor.current?.discardRecovery();
    setBusy(true);
    try {
      setSelected(await request(`/api/v1/decisions/${encodeURIComponent(id)}`));
      setNewEditId(null);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not open decision."); }
    finally { setBusy(false); }
  }
  function closeDraft() {
    window.history.replaceState(null, "", "/dashboard/decisions");
    setSelected(null);
    setNewEditId(null);
    void loadList();
  }

  return <WorkPage>
    <WorkPageHeader context={props.workspaceName} title="Decisions" description="Keep the question, outcome, and reasoning together with the work they inform." actions={<div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" asChild><a download href={`/api/v1/decisions/export?project=${encodeURIComponent(props.projectId)}`}>Export project log</a></Button>
      {props.canWrite && <><ImportDecision disabled={busy} onImport={draft => void select({ kind: "new", draft })} /><Button size="sm" className="h-9" onClick={() => void select({ kind: "new" })} disabled={busy || selected?.id === ":new"}><Plus className="size-4" /> New decision</Button></>}</div>} />
    {notice && <p role="status" className="text-sm text-primary">{notice}</p>}
    {error && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(16rem,21rem)_minmax(0,1fr)]">
      <section aria-label="Decision list" className="min-w-0 lg:sticky lg:top-20">
        <div className="mb-3 flex items-center justify-between text-sm"><h2 className="font-medium">Decision log</h2>{!loading && !listError && <span className="tabular-nums text-muted-foreground">{items.length}</span>}</div>
        <Button variant={reviews ? "secondary" : "outline"} size="sm" className="mb-3" aria-pressed={reviews}
          onClick={() => { setReviews(!reviews); setListPage(0); setListQuery(""); }}>My reviews</Button>
        {reviews ? <p className="mb-3 text-sm text-muted-foreground">Overdue and due in the next seven days.</p> : <><label htmlFor="decision-list-search" className="text-sm">Search decisions</label><Input id="decision-list-search" className="mb-3 mt-1" value={listQuery} maxLength={100} onChange={event => { setListQuery(event.target.value); setListPage(0); }} /></>}
        {loading ? <p role="status" className="text-sm text-muted-foreground">Loading decisions...</p> : listError ? <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-4 text-sm text-destructive"><p>{listError}</p><button type="button" className="mt-2 underline underline-offset-4" onClick={() => void loadList()}>Try again</button></div> : items.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground"><BookOpenCheck className="mb-3 size-5" aria-hidden="true" />{listQuery.trim() ? <><p>No decisions match your search.</p><button type="button" className="mt-2 text-primary underline underline-offset-4" onClick={() => { setListQuery(""); setListPage(0); }}>Clear search</button></> : listPage > 0 ? <p>No decisions on this page. Use Previous to go back.</p> : reviews ? <p>No upcoming reviews for you.</p> : <><p>No decisions yet.</p><p className="mt-1">{props.canWrite ? "Create a draft to record your first decision." : "A project member can add a decision."}</p></>}</div> :
          <ul className="divide-y rounded-xl border border-border bg-card">{items.map((item) => <li key={item.id}><button type="button" disabled={busy} onClick={() => void select({ kind: "open", id: item.id })} aria-current={selected?.id === item.id ? "true" : undefined} className={`w-full px-4 py-3.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring ${selected?.id === item.id ? "bg-muted" : ""}`}><div className="flex items-start justify-between gap-2"><span className="min-w-0 truncate font-medium">{item.title || "Untitled draft"}</span><Badge variant={item.status === "DECIDED" ? "success" : item.status === "DRAFT" ? "warning" : "outline"} className="shrink-0">{item.status === "DRAFT" ? "Draft" : item.status === "DECIDED" ? "Decided" : "Superseded"}</Badge></div><span className="mt-1 flex items-center gap-1.5 truncate text-xs text-muted-foreground tabular-nums"><span className="truncate">{item.owner?.name || "No owner"}</span><span aria-hidden="true">·</span><span className="shrink-0">{item.reviewDate ? reviewLabel(item.reviewDate) : `Updated ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(item.updatedAt))}`}</span></span></button></li>)}</ul>}
        {!loading && !listError && (listPage > 0 || items.length >= 100) && <div className="mt-3"><WorkPagination previousDisabled={loading || listPage === 0} nextDisabled={loading || Boolean(listError) || items.length < 100} onPrevious={() => setListPage(listPage - 1)} onNext={() => setListPage(listPage + 1)} /></div>}
      </section>
      <section inert={busy} aria-busy={busy} ref={detailsRef} className={selected ? "order-first min-w-0 scroll-mt-20 lg:order-none" : "min-w-0 scroll-mt-20"} aria-label="Decision details">
        {selected ? <DecisionDetail key={`${selected.id}:${selected.version}`} decision={selected} openedForReading={openedForReading} items={items} defaultEditing={selected.id === newEditId} {...props} editorRef={editor} onCloseDraft={closeDraft} onSaved={async (saved) => {
          if (selected.id.startsWith(":")) window.history.replaceState(null, "", decisionPath(saved.id));
          setOpenedForReading(false); setSelected(saved); setNewEditId(null); void loadList(); }} onReload={() => void reload(selected.id)} onOpen={(id) => select({ kind: "open", id })} /> : <div className="rounded-xl border border-border bg-card p-6 sm:p-8"><h2 className="text-xl font-semibold">Capture the reasoning</h2><p className="mt-2 max-w-md text-pretty text-sm leading-6 text-muted-foreground">Select a decision to see its context and related work{props.canWrite ? ", or create a draft to get started." : "."}</p></div>}
      </section>
    </div>
    <Dialog open={!!pending} onOpenChange={(open) => { if (!open) setPending(null); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Save this decision before continuing?</DialogTitle>
          <DialogDescription>Your edits will be lost if you discard them.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setPending(null)}>Stay</Button>
          <Button variant="destructive" onClick={() => pending && void select(pending, false, true)}>Discard</Button>
          <Button onClick={() => pending && void select(pending, true)}>Save and continue</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </WorkPage>;
}

const formatShortDate = (value: string | null) =>
  value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value)) : "Not set";

function DecisionDetail({ openedForReading, currentUserId, workspaceId, projectId, onCloseDraft, editorRef, decision, defaultEditing = false, canWrite, members, onSaved, onReload, onOpen }: Props & { openedForReading: boolean; onCloseDraft: () => void; decision: Decision; items: Decision[]; defaultEditing?: boolean; editorRef: Ref<EditorHandle>; onSaved: (saved: Decision) => Promise<void>; onReload: () => void; onOpen: (id: string) => Promise<void> }) {
  const editable = canWrite && decision.status !== "SUPERSEDED";
  const local = decision.id.startsWith(":");
  const recoveryKey = `meldora:decision:${currentUserId}:${workspaceId}:${projectId}:${decision.id}`;
  const [recovery, setRecovery] = useState(() => editable ? readRecovery(recoveryKey) : null);
  const recovered = recovery?.version === decision.version;
  const [editing, setEditing] = useState(() => editable && (defaultEditing || recovered));
  const initial: DraftFields = {
    title: decision.title, question: decision.question || "", context: decision.context || "",
    alternatives: decision.alternatives.join("\n"), outcome: decision.outcome || "", rationale: decision.rationale || "",
    ownerId: decision.ownerId || "", participants: decision.participants.map(p => p.userId),
    taskIds: decision.links.flatMap(link => link.taskId ? [link.taskId] : []),
    documentIds: decision.links.flatMap(link => link.documentId ? [link.documentId] : []),
    effectiveDate: dateValue(decision.effectiveDate), reviewDate: dateValue(decision.reviewDate), replacementId: "",
  };
  const [fields, setFields] = useState(recovered ? recovery.fields : initial);
  const { title, question, context, alternatives, outcome, rationale, ownerId, participants, taskIds, documentIds, effectiveDate, reviewDate, replacementId } = fields;
  const [storageFailed, setStorageFailed] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [discardOpen, setDiscardOpen] = useState(false);
  const dirty = JSON.stringify(fields) !== JSON.stringify(initial);
  function change<K extends keyof DraftFields>(key: K) {
    return (value: DraftFields[K]) => {
      const next = { ...fields, [key]: value };
      setFields(next);
      if (JSON.stringify(next) === JSON.stringify(initial)) {
        clearRecovery(recoveryKey);
        setRecovery(null);
      } else {
        setStorageFailed(!storeRecovery(recoveryKey, decision.version, next));
      }
    };
  }
  useEffect(() => {
    if (!dirty) return;
    const beforeContext = (event: Event) => { if (!window.confirm("Your decision changes are not saved. Switch anyway?")) event.preventDefault(); };
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const beforeNavigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download") || link.origin !== window.location.origin || link.href === window.location.href) return;
      if (!window.confirm("Your decision changes are not saved. Leave this page?")) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("meldora:before-context-change", beforeContext);
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", beforeNavigation, true);
    return () => { window.removeEventListener("meldora:before-context-change", beforeContext); window.removeEventListener("beforeunload", beforeUnload); document.removeEventListener("click", beforeNavigation, true); };
  }, [dirty]);
  const fieldClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-70";
  const toggle = (items: string[], set: (value: string[]) => void, id: string) => set(items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);
  function resetFormToDecision() {
    clearRecovery(recoveryKey);
    setRecovery(null);
    setFields(initial);
    setError("");
  }
  function switchToReadView() {
    if (dirty) { setDiscardOpen(true); return; }
    resetFormToDecision();
    setEditing(false);
  }
  function confirmDiscard() {
    resetFormToDecision();
    setDiscardOpen(false);
    setEditing(local);
  }
  async function deleteDraft() {
    setBusy(true);
    try {
      if (!local) await request(`/api/v1/decisions/${encodeURIComponent(decision.id)}`, {
        method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedVersion: decision.version }),
      });
      clearRecovery(recoveryKey);
      onCloseDraft();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to delete the draft."); }
    finally { setDeleteOpen(false); setBusy(false); }
  }
  async function save(status?: "DECIDED" | "SUPERSEDED" | "REVIEWED") {
    if (!title.trim()) { setError("Give the draft a title before saving."); return false; }
    setBusy(true); setError("");
    try {
      const saved = await request(local ? "/api/v1/decisions" : `/api/v1/decisions/${encodeURIComponent(decision.id)}`, {
        method: local ? "POST" : "PUT",
        headers: { "Content-Type": "application/json", "x-meldora-project": projectId },
        body: JSON.stringify(status === "REVIEWED" ? { expectedVersion: decision.version, reviewed: true } : {
        ...(!local && { expectedVersion: decision.version }), title, question: question || null, context: context || null,
        alternatives: alternatives.split("\n").map((line) => line.trim()).filter(Boolean), outcome: outcome || null, rationale: rationale || null,
        ownerId: ownerId || null, participantIds: participants, effectiveDate: effectiveDate || null, reviewDate: reviewDate || null,
        links: [...taskIds.map((targetId) => ({ type: "EXPLAINS_TASK", targetId })), ...documentIds.map((targetId) => ({ type: "DOCUMENTED_IN", targetId }))],
        ...(status ? { status } : {}), ...(status === "SUPERSEDED" ? { replacementId } : {}),
      }) });
      clearRecovery(recoveryKey);
      if (status === "DECIDED" && saved.status === "DECIDED") trackFunnelEvent("activation_milestone", { kind: "decision" });
      // A successful write must remain successful even when the history refresh fails.
      const detail = await request(`/api/v1/decisions/${encodeURIComponent(saved.id)}`).catch(() => saved);
      await onSaved(detail);
      window.dispatchEvent(new Event("notifications:refresh"));
      return true;
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save decision."); return false; }
    finally { setBusy(false); }
  }
  useImperativeHandle(editorRef, () => ({ dirty, busy, discardRecovery: () => clearRecovery(recoveryKey), save: () => save() }));
  const showEditor = editable && editing;
  const counted = useRef(false);
  const recordRead = useCallback(() => {
    if (!openedForReading || counted.current || showEditor || !decision.creatorId || decision.status !== "DECIDED") return;
    counted.current = true;
    trackLinkedDecision(currentUserId, workspaceId, decision.creatorId === currentUserId);
  }, [openedForReading, currentUserId, workspaceId, decision.creatorId, decision.status, showEditor]);
  useEffect(() => {
    if (decision.links.length) recordRead();
  }, [decision.links.length, recordRead]);
  const participantNames = decision.participants.map((participant) => {
    const member = members.find((item) => item.id === participant.userId);
    return member?.name || member?.email || participant.user?.name || "Former member";
  });
  const hasSpecContent = Boolean(
    decision.question || decision.context || decision.alternatives.length > 0 || decision.outcome || decision.rationale,
  );

  return <article className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
      <div className="min-w-0 flex-[1_1_16rem]">
        <p className="text-xs font-medium text-muted-foreground">Decision record</p>
        <h2 className="mt-0.5 break-words text-balance text-xl font-semibold tracking-tight">{decision.title || "Untitled draft"}</h2>
        {!showEditor && (
          <dl className="mt-4 grid gap-3 rounded-lg border border-border/70 bg-muted/20 p-3.5 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-muted-foreground">Owner</dt>
              <dd className="mt-0.5 font-medium text-foreground">{decision.owner?.name || "Unassigned"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Effective date</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-foreground">{formatShortDate(decision.effectiveDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Review date</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-foreground">{formatShortDate(decision.reviewDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Last updated</dt>
              <dd className="mt-0.5 font-medium tabular-nums text-foreground">{formatShortDate(decision.updatedAt)}</dd>
            </div>
          </dl>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!local && <CopyWorkLink kind="decision" id={decision.id} />}
        {!showEditor && <Button variant="outline" size="sm" asChild><a download href={`/api/v1/decisions/${encodeURIComponent(decision.id)}/markdown`}>Export Markdown</a></Button>}
        <Badge variant={decision.status === "DECIDED" ? "success" : decision.status === "DRAFT" ? "warning" : "outline"}>{decision.status === "DRAFT" ? "Draft" : decision.status === "DECIDED" ? "Decided" : "Superseded"}</Badge>
        {editable && !showEditor && (
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" /> Edit decision
          </Button>
        )}
        {showEditor && !local && (
          <Button type="button" variant="ghost" size="sm" onClick={switchToReadView}>
            <Eye className="size-3.5" /> Read view
          </Button>
        )}
      </div>
    </header>
    {local && <p className="rounded-md bg-accent p-3 text-sm leading-6 text-accent-foreground">
      {decision.id === ":example" ? "This example is editable. Replace the sample text with your team’s reasoning. " : ""}
      Save a draft to share it with the project. You can then mark it decided.
    </p>}
    {recovered && <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
      Recovered unsaved edits from this tab.
      <Button size="sm" variant="outline" disabled={busy} onClick={() => setDiscardOpen(true)}>Discard edits</Button>
    </div>}
    {recovery && !recovered && <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer">A newer revision exists. Review your earlier unsaved text before editing.</summary>
      <pre className="mt-3 whitespace-pre-wrap break-words">{[recovery.fields.title, recovery.fields.question, recovery.fields.context, recovery.fields.alternatives, recovery.fields.outcome, recovery.fields.rationale].filter(Boolean).join("\n\n")}</pre>
      <Button variant="outline" size="sm" className="mt-2" onClick={() => { if (!dirty) clearRecovery(recoveryKey); setRecovery(null); }}>Dismiss earlier copy</Button>
    </details>}
    {dirty && <p className="text-xs text-muted-foreground" role="status">{storageFailed ? "This tab could not keep a recovery copy. Save before leaving." : "Unsaved changes · Recovery copy kept in this tab for up to 24 hours."}</p>}
    {decision.status === "SUPERSEDED" && <div className="rounded-lg border border-border bg-muted/60 p-4 text-sm text-muted-foreground"><p>This decision has been superseded and can no longer be edited.</p>{decision.replacement && <button type="button" className="mt-2 font-medium text-primary underline underline-offset-4" onClick={() => void onOpen(decision.replacement!.replacementId)}>Open replacement decision</button>}</div>}

    {!showEditor && decision.status === "DECIDED" && decision.reviewDate && new Date(decision.reviewDate) <= reviewWindow().end && (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3 text-sm">
        <div><p className="font-medium">{reviewLabel(decision.reviewDate)}</p>
          {currentUserId === decision.ownerId && <p className="text-muted-foreground">{editable ? "Edit to reschedule, or mark reviewed to clear this date." : "Ask a project editor to update the review date."}</p>}
        </div>
        {editable && currentUserId === decision.ownerId && <Button variant="outline" size="sm" disabled={busy || dirty} onClick={() => void save("REVIEWED")}>Mark reviewed</Button>}
      </div>
    )}
    {showEditor ? (
      <fieldset disabled={busy} className="space-y-5 disabled:opacity-80">
        <div className="space-y-1.5"><label htmlFor="decision-title" className="text-sm font-medium">Title</label><Input id="decision-title" value={title} maxLength={200} onChange={(event) => change("title")(event.target.value)} placeholder="What was decided?" /></div>
        <div className="space-y-1.5"><label htmlFor="decision-question" className="text-sm font-medium">Question</label><textarea id="decision-question" value={question} onChange={(event) => change("question")(event.target.value)} maxLength={4000} rows={2} className={fieldClass} placeholder="What question needed an answer?" /></div>
        <div className="space-y-1.5"><label htmlFor="decision-context" className="text-sm font-medium">Context</label><textarea id="decision-context" value={context} onChange={(event) => change("context")(event.target.value)} maxLength={20000} rows={3} className={fieldClass} placeholder="What led to this decision?" /></div>
        <div className="space-y-1.5"><label htmlFor="decision-alternatives" className="text-sm font-medium">Alternatives considered</label><textarea id="decision-alternatives" value={alternatives} onChange={(event) => change("alternatives")(event.target.value)} rows={3} className={fieldClass} placeholder="One alternative per line" /><p className="text-xs text-muted-foreground">Enter each alternative on a separate line.</p></div>
        <div className="space-y-1.5"><label htmlFor="decision-outcome" className="text-sm font-medium">Decision</label><textarea id="decision-outcome" value={outcome} onChange={(event) => change("outcome")(event.target.value)} maxLength={10000} rows={3} className={fieldClass} placeholder="What did the team choose?" /></div>
        <div className="space-y-1.5"><label htmlFor="decision-rationale" className="text-sm font-medium">Rationale</label><textarea id="decision-rationale" value={rationale} onChange={(event) => change("rationale")(event.target.value)} maxLength={20000} rows={3} className={fieldClass} placeholder="Why was this option chosen?" /></div>
        <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1.5"><label htmlFor="decision-owner" className="text-sm font-medium">Owner</label><Select value={ownerId || "__unassigned__"} onValueChange={(value) => change("ownerId")(value === "__unassigned__" ? "" : value)} disabled={busy}><SelectTrigger id="decision-owner" className="w-full"><SelectValue placeholder="Select an owner" /></SelectTrigger><SelectContent><SelectItem value="__unassigned__">Select an owner</SelectItem>{ownerId && !members.some((member) => member.id === ownerId) && <SelectItem value={ownerId}>Former member — choose a current owner</SelectItem>}{members.map((member) => <SelectItem key={member.id} value={member.id}>{member.name || member.email}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1.5"><label htmlFor="decision-review" className="text-sm font-medium">Review date</label><Input id="decision-review" type="date" value={reviewDate} onChange={(event) => change("reviewDate")(event.target.value)} /></div></div>
        <div className="space-y-1.5"><label htmlFor="decision-effective" className="text-sm font-medium">Effective date</label><Input id="decision-effective" type="date" value={effectiveDate} onChange={(event) => change("effectiveDate")(event.target.value)} /></div>
        <fieldset className="space-y-2"><legend className="text-sm font-medium">Participants</legend>{members.map((member) => <label key={member.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={participants.includes(member.id)} onChange={() => toggle(participants, change("participants"), member.id)} />{member.name || member.email}</label>)}{participants.filter((id) => !members.some((member) => member.id === id)).map((id) => <label key={id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked onChange={() => toggle(participants, change("participants"), id)} />Former member (remove to save)</label>)}</fieldset>
        <ResourcePicker kind="task" label="Related tasks" selected={taskIds} initial={decision.links.flatMap(link => link.task ? [link.task] : [])} onChange={change("taskIds")} />
        <ResourcePicker kind="document" label="Related documents" selected={documentIds} initial={decision.links.flatMap(link => link.document ? [link.document] : [])} onChange={change("documentIds")} />
      </fieldset>
    ) : (
      <div className="space-y-6">
        {!hasSpecContent && (
          <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            No decision details have been written yet.{editable ? " Choose Edit decision to fill in the question, context, outcome, and rationale." : ""}
          </p>
        )}
        {decision.question && (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Question</h3>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-base font-medium leading-relaxed text-foreground">{decision.question}</p>
          </section>
        )}
        {decision.context && (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Context</h3>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">{decision.context}</p>
          </section>
        )}
        {decision.alternatives.length > 0 && (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Alternatives considered</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-foreground">
              {decision.alternatives.map((alternative, index) => (
                <li key={`${index}-${alternative}`} className="break-words">{alternative}</li>
              ))}
            </ul>
          </section>
        )}
        {decision.outcome && (
          <section className="rounded-lg border border-primary/25 border-l-4 border-l-primary bg-accent/40 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">Decision</h3>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-sm font-medium leading-6 text-foreground">{decision.outcome}</p>
          </section>
        )}
        {decision.rationale && (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Rationale</h3>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-6 text-foreground">{decision.rationale}</p>
          </section>
        )}
        {participantNames.length > 0 && (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Participants</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {participantNames.map((name, index) => (
                <Badge key={`${index}-${name}`} variant="secondary">{name}</Badge>
              ))}
            </div>
          </section>
        )}
      </div>
    )}

    {!showEditor && <RelatedWork kind="decision" id={decision.id} onLinked={recordRead} />}
    {decision.links.length > 0 && (
      <div className="space-y-3 border-t border-border pt-5">
        <h3 className="text-sm font-medium">Open linked work</h3>
        <ul className="space-y-2">
          {decision.links.map((link) => {
            if (link.task) {
              return (
                <li key={`t-${link.task.id}`}>
                  <LinkedRecordRow
                    kind="task"
                    title={link.task.title}
                    status={link.task.status}
                    href={`/dashboard/tasks?task=${encodeURIComponent(link.task.id)}`}
                  />
                </li>
              );
            }
            if (link.document) {
              return (
                <li key={`d-${link.document.id}`}>
                  <LinkedRecordRow
                    kind="document"
                    title={link.document.title}
                    href={`/dashboard/documents/${encodeURIComponent(link.document.id)}`}
                  />
                </li>
              );
            }
            return null;
          })}
        </ul>
      </div>
    )}
    {error && <p role="alert" className="text-sm text-destructive">{error} {error.includes("reload") && <button type="button" className="underline" onClick={onReload}>Reload decision</button>}</p>}
    {showEditor && (
      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        <Button onClick={() => void save()} disabled={busy || !title.trim()}>{local ? "Save draft" : "Save changes"}</Button>
        {!local && decision.status === "DRAFT" && <Button variant="outline" onClick={() => void save("DECIDED")} disabled={busy}>Mark decided</Button>}
        {decision.status !== "DRAFT" && <Button variant="ghost" onClick={switchToReadView} disabled={busy}>Cancel</Button>}
      </div>
    )}
    {editable && decision.status === "DECIDED" && (
      <div className="space-y-3 rounded-lg border border-border bg-muted/25 p-4">
        <ResourcePicker kind="decision" label="Replace this decision" selected={replacementId ? [replacementId] : []} initial={[]} excludeId={decision.id} single onChange={(ids) => change("replacementId")(ids[0] || "")} />
        <Button variant="outline" disabled={busy || !replacementId} onClick={() => void save("SUPERSEDED")}>Mark superseded</Button>
      </div>
    )}
    {editable && decision.status === "DRAFT" && currentUserId === decision.creatorId && <div className="border-t pt-3">
      <Button variant="ghost" size="sm" disabled={busy} className="text-destructive" onClick={() => setDeleteOpen(true)}>{local ? "Discard draft" : "Delete draft"}</Button>
    </div>}
    <ConfirmDialog open={deleteOpen} onOpenChange={setDeleteOpen} busy={busy} onConfirm={deleteDraft}
      title={local ? "Discard this draft?" : "Delete this draft from the project?"}
      description={local ? "This clears your unsaved text and its recovery copy." : "This permanently removes this draft, its revisions and its links for everyone. Linked tasks, documents and pull requests will remain."}
      confirmLabel={local ? "Discard draft" : "Delete draft"} />
    {decision.revisions && <RevisionHistory id={decision.id} revisions={decision.revisions} />}
    <ConfirmDialog
      open={discardOpen}
      onOpenChange={setDiscardOpen}
      title="Discard unsaved changes?"
      description="This removes your unsaved changes and their recovery copy."
      confirmLabel="Discard changes"
      onConfirm={confirmDiscard}
    />
  </article>;
}

function ResourcePicker({ kind, label, selected, initial, onChange, excludeId, single }: { kind: 'task' | 'document' | 'decision'; label: string; selected: string[]; initial: Option[]; onChange: (ids: string[]) => void; excludeId?: string; single?: boolean }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [results, setResults] = useState<Option[]>([]);
  const [known, setKnown] = useState<Option[]>(initial);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ kind, q: query, page: String(page) });
      request(`/api/v1/decisions/options?${params}`).then((data) => {
        if (!active) return;
        setResults(data.items);
        setKnown(previous => [...previous.filter(item => !data.items.some((next: Option) => next.id === item.id)), ...data.items]);
        setHasMore(data.hasMore);
        setError('');
      }).catch(() => { if (active) { setResults([]); setError('Could not load options. Change the search to retry.'); } });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [kind, query, page]);
  const visible = [...known.filter(item => selected.includes(item.id)), ...results.filter(item => !selected.includes(item.id))].filter(item => item.id !== excludeId);
  return <fieldset className="space-y-2"><legend className="text-sm font-medium">{label}</legend><label className="block text-xs text-muted-foreground" htmlFor={`search-${kind}`}>Search {label.toLowerCase()}</label><Input id={`search-${kind}`} value={query} maxLength={100} onChange={event => { setQuery(event.target.value); setPage(0); }} />{error && <p role="alert" className="text-sm text-destructive">{error}</p>}{visible.map(item => <label key={item.id} className="flex items-center gap-2 text-sm"><input type={single ? 'radio' : 'checkbox'} name={single ? 'replacement' : undefined} checked={selected.includes(item.id)} onChange={() => onChange(single ? [item.id] : selected.includes(item.id) ? selected.filter(id => id !== item.id) : [...selected, item.id])} />{item.title || 'Untitled'}</label>)}{(page > 0 || hasMore) && <div className="flex gap-2"><Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button type="button" variant="outline" size="sm" disabled={!hasMore} onClick={() => setPage(page + 1)}>Next</Button></div>}</fieldset>;
}
