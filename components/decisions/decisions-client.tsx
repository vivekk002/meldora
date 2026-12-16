"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpenCheck, Eye, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WorkPage, WorkPageHeader, WorkPagination } from "@/components/dashboard/work-page";
import { LinkedRecordRow } from "@/components/dashboard/linked-record-row";
import { trackFunnelEvent } from "@/lib/analytics";

type Option = { id: string; title: string; status?: string };
type Member = { id: string; name: string | null; email: string };
type LinkItem = { type: "EXPLAINS_TASK" | "DOCUMENTED_IN"; taskId: string | null; documentId: string | null; task: Option | null; document: Option | null };
type Decision = {
  id: string; title: string; status: "DRAFT" | "DECIDED" | "SUPERSEDED"; version: number;
  context: string | null; question: string | null; alternatives: string[]; outcome: string | null; rationale: string | null;
  ownerId: string | null; owner: { id: string; name: string | null } | null;
  effectiveDate: string | null; reviewDate: string | null; updatedAt: string;
  participants: { userId: string; user?: { id: string; name: string | null } }[]; links: LinkItem[]; replacement: { replacementId: string } | null;
  revisions?: { id: string; action: string; createdAt: string; actor: { name: string | null } }[];
};
type Props = { workspaceName: string; canWrite: boolean; currentUserId: string; members: Member[]; initialDecisionId?: string };

async function request(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: "no-store", ...init });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || "Unable to complete the request. Please try again.");
  return body;
}
const dateValue = (value: string | null) => value?.slice(0, 10) || "";

export default function DecisionsClient(props: Props) {
  const [items, setItems] = useState<Decision[]>([]);
  const [selected, setSelected] = useState<Decision | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");
  const [listQuery, setListQuery] = useState("");
  const [listPage, setListPage] = useState(0);
  const [newEditId, setNewEditId] = useState<string | null>(null);
  const listRequest = useRef(0);
  const detailsRef = useRef<HTMLElement>(null);
  const loadList = useCallback(async () => {
    const sequence = ++listRequest.current;
    setLoading(true); setListError("");
    try { const result = await request(`/api/v1/decisions?${new URLSearchParams({ q: listQuery, page: String(listPage) })}`); if (sequence === listRequest.current) setItems(result); }
    catch (err) { if (sequence === listRequest.current) setListError(err instanceof Error ? err.message : "Could not load decisions."); }
    finally { if (sequence === listRequest.current) setLoading(false); }
  }, [listQuery, listPage]);
  useEffect(() => { void loadList(); }, [loadList]);
  useEffect(() => {
    if (!props.initialDecisionId) return;
    let active = true;
    request(`/api/v1/decisions/${encodeURIComponent(props.initialDecisionId)}`)
      .then((decision) => { if (active) setSelected(decision); })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not open decision."); });
    return () => { active = false; };
  }, [props.initialDecisionId]);
  async function open(id: string, preserveNewEdit = false) {
    setBusy(true); setError("");
    if (!preserveNewEdit) setNewEditId(null);
    try { setSelected(await request(`/api/v1/decisions/${encodeURIComponent(id)}`)); if (window.matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => detailsRef.current?.scrollIntoView({ block: "start" })); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not open decision."); }
    finally { setBusy(false); }
  }
  async function create() {
    setBusy(true); setError("");
    try {
      const decision = await request("/api/v1/decisions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ownerId: props.currentUserId }) });
      trackFunnelEvent("activation_milestone", { kind: "decision" });
      setNewEditId(decision.id);
      await loadList();
      await open(decision.id, true);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create decision."); }
    finally { setBusy(false); }
  }
  return <WorkPage>
    <WorkPageHeader context={props.workspaceName} title="Decisions" description="Keep the question, outcome, and reasoning together with the work they inform." actions={props.canWrite && <Button size="sm" className="h-9" onClick={() => void create()} disabled={busy}><Plus className="size-4" /> New decision</Button>} />
    {error && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(16rem,21rem)_minmax(0,1fr)]">
      <section aria-label="Decision list" className="min-w-0 lg:sticky lg:top-20">
        <div className="mb-3 flex items-center justify-between text-sm"><h2 className="font-medium">Decision log</h2>{!loading && !listError && <span className="tabular-nums text-muted-foreground">{items.length}</span>}</div>
        <label htmlFor="decision-list-search" className="text-sm">Search decisions</label><Input id="decision-list-search" className="mb-3 mt-1" value={listQuery} maxLength={100} onChange={event => { setListQuery(event.target.value); setListPage(0); }} />
        {loading ? <p role="status" className="text-sm text-muted-foreground">Loading decisions...</p> : listError ? <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-4 text-sm text-destructive"><p>{listError}</p><button type="button" className="mt-2 underline underline-offset-4" onClick={() => void loadList()}>Try again</button></div> : items.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground"><BookOpenCheck className="mb-3 size-5" aria-hidden="true" />{listQuery.trim() ? <><p>No decisions match your search.</p><button type="button" className="mt-2 text-primary underline underline-offset-4" onClick={() => { setListQuery(""); setListPage(0); }}>Clear search</button></> : listPage > 0 ? <p>No decisions on this page. Use Previous to go back.</p> : <><p>No decisions yet.</p><p className="mt-1">{props.canWrite ? "Create a draft to record your first decision." : "A project member can add a decision."}</p></>}</div> :
          <ul className="divide-y rounded-xl border border-border bg-card">{items.map((item) => <li key={item.id}><button type="button" disabled={busy} onClick={() => void open(item.id)} aria-current={selected?.id === item.id ? "true" : undefined} className={`w-full px-4 py-3.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring ${selected?.id === item.id ? "bg-muted" : ""}`}><div className="flex items-start justify-between gap-2"><span className="min-w-0 truncate font-medium">{item.title || "Untitled draft"}</span><Badge variant={item.status === "DECIDED" ? "success" : item.status === "DRAFT" ? "warning" : "outline"} className="shrink-0">{item.status === "DRAFT" ? "Draft" : item.status === "DECIDED" ? "Decided" : "Superseded"}</Badge></div><span className="mt-1 flex items-center gap-1.5 truncate text-xs text-muted-foreground tabular-nums"><span className="truncate">{item.owner?.name || "No owner"}</span><span aria-hidden="true">·</span><span className="shrink-0">{item.reviewDate ? `Review ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(item.reviewDate))}` : `Updated ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(item.updatedAt))}`}</span></span></button></li>)}</ul>}
        {!loading && !listError && (listPage > 0 || items.length >= 100) && <div className="mt-3"><WorkPagination previousDisabled={loading || listPage === 0} nextDisabled={loading || Boolean(listError) || items.length < 100} onPrevious={() => setListPage(listPage - 1)} onNext={() => setListPage(listPage + 1)} /></div>}
      </section>
      <section ref={detailsRef} className="min-w-0 scroll-mt-20" aria-label="Decision details">
        {selected ? <DecisionDetail key={`${selected.id}:${selected.version}`} decision={selected} items={items} defaultEditing={selected.id === newEditId} {...props} onSaved={async (id) => { setNewEditId(null); await loadList(); await open(id); }} onReload={() => void open(selected.id)} onOpen={(id) => open(id)} /> : <div className="rounded-xl border border-border bg-card p-6 sm:p-8"><h2 className="text-xl font-semibold">Capture the reasoning</h2><p className="mt-2 max-w-md text-pretty text-sm leading-6 text-muted-foreground">Select a decision to see its context and related work{props.canWrite ? ", or create a draft to get started." : "."}</p></div>}
      </section>
    </div>
  </WorkPage>;
}

const formatShortDate = (value: string | null) =>
  value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)) : "Not set";

function DecisionDetail({ decision, defaultEditing = false, canWrite, members, onSaved, onReload, onOpen }: Props & { decision: Decision; items: Decision[]; defaultEditing?: boolean; onSaved: (id: string) => Promise<void>; onReload: () => void; onOpen: (id: string) => Promise<void> }) {
  const editable = canWrite && decision.status !== "SUPERSEDED";
  const [editing, setEditing] = useState(() => editable && defaultEditing);
  const [title, setTitle] = useState(decision.title);
  const [question, setQuestion] = useState(decision.question || "");
  const [context, setContext] = useState(decision.context || "");
  const [alternatives, setAlternatives] = useState(decision.alternatives.join("\n"));
  const [outcome, setOutcome] = useState(decision.outcome || "");
  const [rationale, setRationale] = useState(decision.rationale || "");
  const [ownerId, setOwnerId] = useState(decision.ownerId || "");
  const [participants, setParticipants] = useState(decision.participants.map((p) => p.userId));
  const [taskIds, setTaskIds] = useState(decision.links.flatMap((link) => link.taskId ? [link.taskId] : []));
  const [documentIds, setDocumentIds] = useState(decision.links.flatMap((link) => link.documentId ? [link.documentId] : []));
  const [effectiveDate, setEffectiveDate] = useState(dateValue(decision.effectiveDate));
  const [reviewDate, setReviewDate] = useState(dateValue(decision.reviewDate));
  const [replacementId, setReplacementId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [discardOpen, setDiscardOpen] = useState(false);
  const dirty = title !== decision.title || question !== (decision.question || "") || context !== (decision.context || "") || alternatives !== decision.alternatives.join("\n") || outcome !== (decision.outcome || "") || rationale !== (decision.rationale || "") || ownerId !== (decision.ownerId || "") || effectiveDate !== dateValue(decision.effectiveDate) || reviewDate !== dateValue(decision.reviewDate) || replacementId !== "" || JSON.stringify([...participants].sort()) !== JSON.stringify(decision.participants.map((p) => p.userId).sort()) || JSON.stringify([...taskIds].sort()) !== JSON.stringify(decision.links.flatMap((link) => link.taskId ? [link.taskId] : []).sort()) || JSON.stringify([...documentIds].sort()) !== JSON.stringify(decision.links.flatMap((link) => link.documentId ? [link.documentId] : []).sort());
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
    setTitle(decision.title);
    setQuestion(decision.question || "");
    setContext(decision.context || "");
    setAlternatives(decision.alternatives.join("\n"));
    setOutcome(decision.outcome || "");
    setRationale(decision.rationale || "");
    setOwnerId(decision.ownerId || "");
    setParticipants(decision.participants.map((p) => p.userId));
    setTaskIds(decision.links.flatMap((link) => link.taskId ? [link.taskId] : []));
    setDocumentIds(decision.links.flatMap((link) => link.documentId ? [link.documentId] : []));
    setEffectiveDate(dateValue(decision.effectiveDate));
    setReviewDate(dateValue(decision.reviewDate));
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
    setEditing(false);
  }
  async function save(status?: "DECIDED" | "SUPERSEDED") {
    setBusy(true); setError("");
    try {
      await request(`/api/v1/decisions/${encodeURIComponent(decision.id)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        expectedVersion: decision.version, title, question: question || null, context: context || null,
        alternatives: alternatives.split("\n").map((line) => line.trim()).filter(Boolean), outcome: outcome || null, rationale: rationale || null,
        ownerId: ownerId || null, participantIds: participants, effectiveDate: effectiveDate || null, reviewDate: reviewDate || null,
        links: [...taskIds.map((targetId) => ({ type: "EXPLAINS_TASK", targetId })), ...documentIds.map((targetId) => ({ type: "DOCUMENTED_IN", targetId }))],
        ...(status ? { status } : {}), ...(status === "SUPERSEDED" ? { replacementId } : {}),
      }) });
      await onSaved(decision.id);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save decision."); }
    finally { setBusy(false); }
  }
  const showEditor = editable && editing;
  const participantNames = decision.participants.map((participant) => {
    const member = members.find((item) => item.id === participant.userId);
    return member?.name || member?.email || participant.user?.name || "Former member";
  });
  const hasSpecContent = Boolean(
    decision.question || decision.context || decision.alternatives.length > 0 || decision.outcome || decision.rationale,
  );

  return <article className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
      <div className="min-w-0 flex-1">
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
      <div className="flex shrink-0 items-center gap-2">
        <Badge variant={decision.status === "DECIDED" ? "success" : decision.status === "DRAFT" ? "warning" : "outline"}>{decision.status === "DRAFT" ? "Draft" : decision.status === "DECIDED" ? "Decided" : "Superseded"}</Badge>
        {editable && !showEditor && (
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" /> Edit decision
          </Button>
        )}
        {showEditor && (
          <Button type="button" variant="ghost" size="sm" onClick={switchToReadView}>
            <Eye className="size-3.5" /> Read view
          </Button>
        )}
      </div>
    </header>
    {decision.status === "SUPERSEDED" && <div className="rounded-lg border border-border bg-muted/60 p-4 text-sm text-muted-foreground"><p>This decision has been superseded and can no longer be edited.</p>{decision.replacement && <button type="button" className="mt-2 font-medium text-primary underline underline-offset-4" onClick={() => void onOpen(decision.replacement!.replacementId)}>Open replacement decision</button>}</div>}

    {showEditor ? (
      <fieldset disabled={busy} className="space-y-5 disabled:opacity-80">
        <div className="space-y-1.5"><label htmlFor="decision-title" className="text-sm font-medium">Title</label><Input id="decision-title" value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} placeholder="What was decided?" /></div>
        <div className="space-y-1.5"><label htmlFor="decision-question" className="text-sm font-medium">Question</label><textarea id="decision-question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={4000} rows={2} className={fieldClass} placeholder="What question needed an answer?" /></div>
        <div className="space-y-1.5"><label htmlFor="decision-context" className="text-sm font-medium">Context</label><textarea id="decision-context" value={context} onChange={(event) => setContext(event.target.value)} maxLength={20000} rows={3} className={fieldClass} placeholder="What led to this decision?" /></div>
        <div className="space-y-1.5"><label htmlFor="decision-alternatives" className="text-sm font-medium">Alternatives considered</label><textarea id="decision-alternatives" value={alternatives} onChange={(event) => setAlternatives(event.target.value)} rows={3} className={fieldClass} placeholder="One alternative per line" /><p className="text-xs text-muted-foreground">Enter each alternative on a separate line.</p></div>
        <div className="space-y-1.5"><label htmlFor="decision-outcome" className="text-sm font-medium">Decision</label><textarea id="decision-outcome" value={outcome} onChange={(event) => setOutcome(event.target.value)} maxLength={10000} rows={3} className={fieldClass} placeholder="What did the team choose?" /></div>
        <div className="space-y-1.5"><label htmlFor="decision-rationale" className="text-sm font-medium">Rationale</label><textarea id="decision-rationale" value={rationale} onChange={(event) => setRationale(event.target.value)} maxLength={20000} rows={3} className={fieldClass} placeholder="Why was this option chosen?" /></div>
        <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1.5"><label htmlFor="decision-owner" className="text-sm font-medium">Owner</label><Select value={ownerId || "__unassigned__"} onValueChange={(value) => setOwnerId(value === "__unassigned__" ? "" : value)} disabled={busy}><SelectTrigger id="decision-owner" className="w-full"><SelectValue placeholder="Select an owner" /></SelectTrigger><SelectContent><SelectItem value="__unassigned__">Select an owner</SelectItem>{ownerId && !members.some((member) => member.id === ownerId) && <SelectItem value={ownerId}>Former member — choose a current owner</SelectItem>}{members.map((member) => <SelectItem key={member.id} value={member.id}>{member.name || member.email}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1.5"><label htmlFor="decision-review" className="text-sm font-medium">Review date</label><Input id="decision-review" type="date" value={reviewDate} onChange={(event) => setReviewDate(event.target.value)} /></div></div>
        <div className="space-y-1.5"><label htmlFor="decision-effective" className="text-sm font-medium">Effective date</label><Input id="decision-effective" type="date" value={effectiveDate} onChange={(event) => setEffectiveDate(event.target.value)} /></div>
        <fieldset className="space-y-2"><legend className="text-sm font-medium">Participants</legend>{members.map((member) => <label key={member.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={participants.includes(member.id)} onChange={() => toggle(participants, setParticipants, member.id)} />{member.name || member.email}</label>)}{participants.filter((id) => !members.some((member) => member.id === id)).map((id) => <label key={id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked onChange={() => toggle(participants, setParticipants, id)} />Former member (remove to save)</label>)}</fieldset>
        <ResourcePicker kind="task" label="Related tasks" selected={taskIds} initial={decision.links.flatMap(link => link.task ? [link.task] : [])} onChange={setTaskIds} />
        <ResourcePicker kind="document" label="Related documents" selected={documentIds} initial={decision.links.flatMap(link => link.document ? [link.document] : [])} onChange={setDocumentIds} />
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
        <Button onClick={() => void save()} disabled={busy}>Save changes</Button>
        {decision.status === "DRAFT" && <Button variant="outline" onClick={() => void save("DECIDED")} disabled={busy}>Mark decided</Button>}
        {decision.status !== "DRAFT" && <Button variant="ghost" onClick={switchToReadView} disabled={busy}>Cancel</Button>}
      </div>
    )}
    {editable && decision.status === "DECIDED" && (
      <div className="space-y-3 rounded-lg border border-border bg-muted/25 p-4">
        <ResourcePicker kind="decision" label="Replace this decision" selected={replacementId ? [replacementId] : []} initial={[]} excludeId={decision.id} single onChange={(ids) => setReplacementId(ids[0] || "")} />
        <Button variant="outline" disabled={busy || !replacementId} onClick={() => void save("SUPERSEDED")}>Mark superseded</Button>
      </div>
    )}
    {decision.revisions && <div className="space-y-2 border-t border-border pt-4"><h3 className="text-sm font-medium">History</h3><ul className="space-y-2 text-sm tabular-nums text-muted-foreground">{decision.revisions.map((revision) => <li key={revision.id}>{revision.actor.name || "A workspace member"} · {revision.action === "CREATED" ? "created this decision" : revision.action === "UPDATED" ? "updated this decision" : revision.action === "STATUS_DECIDED" ? "marked it decided" : "marked it superseded"} · {new Date(revision.createdAt).toLocaleString()}</li>)}</ul></div>}
    <ConfirmDialog
      open={discardOpen}
      onOpenChange={setDiscardOpen}
      title="Discard unsaved changes?"
      description="Your edits to this decision have not been saved yet. Switching back to read view will discard them."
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
