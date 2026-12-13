"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookOpenCheck, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type Option = { id: string; title: string };
type Member = { id: string; name: string | null; email: string };
type LinkItem = { type: "EXPLAINS_TASK" | "DOCUMENTED_IN"; taskId: string | null; documentId: string | null; task: Option | null; document: Option | null };
type Decision = {
  id: string; title: string; status: "DRAFT" | "DECIDED" | "SUPERSEDED"; version: number;
  context: string | null; question: string | null; alternatives: string[]; outcome: string | null; rationale: string | null;
  ownerId: string | null; owner: { id: string; name: string | null } | null;
  effectiveDate: string | null; reviewDate: string | null; updatedAt: string;
  participants: { userId: string }[]; links: LinkItem[]; replacement: { replacementId: string } | null;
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
  const [listQuery, setListQuery] = useState("");
  const [listPage, setListPage] = useState(0);
  const listRequest = useRef(0);
  const detailsRef = useRef<HTMLElement>(null);
  const loadList = useCallback(async () => {
    const sequence = ++listRequest.current;
    try { const result = await request(`/api/v1/decisions?${new URLSearchParams({ q: listQuery, page: String(listPage) })}`); if (sequence === listRequest.current) { setItems(result); setError(""); } }
    catch (err) { if (sequence === listRequest.current) setError(err instanceof Error ? err.message : "Could not load decisions."); }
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
  async function open(id: string) {
    setBusy(true); setError("");
    try { setSelected(await request(`/api/v1/decisions/${encodeURIComponent(id)}`)); if (window.matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => detailsRef.current?.scrollIntoView({ block: "start" })); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not open decision."); }
    finally { setBusy(false); }
  }
  async function create() {
    setBusy(true); setError("");
    try {
      const decision = await request("/api/v1/decisions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ownerId: props.currentUserId }) });
      await loadList();
      await open(decision.id);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create decision."); }
    finally { setBusy(false); }
  }
  return <div className="mx-auto max-w-6xl space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
      <div><p className="text-sm text-muted-foreground">{props.workspaceName}</p><h1 className="mt-1 text-3xl font-semibold text-foreground">Decisions</h1><p className="mt-2 max-w-xl text-sm text-muted-foreground">Keep the question, outcome, and reasoning together with the work they inform.</p></div>
      {props.canWrite && <Button onClick={() => void create()} disabled={busy}><Plus className="size-4" /> New decision</Button>}
    </div>
    {error && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error} <button type="button" className="underline" onClick={() => void loadList()}>Retry</button></div>}
    <div className="grid gap-6 lg:grid-cols-[minmax(15rem,20rem)_minmax(0,1fr)]">
      <section aria-label="Decision list" className="min-w-0">
        <div className="mb-3 flex items-center justify-between text-sm"><h2 className="font-medium">Decision log</h2><span className="text-muted-foreground">{items.length}</span></div>
        <label htmlFor="decision-list-search" className="text-sm">Search decisions</label><Input id="decision-list-search" className="mb-3 mt-1" value={listQuery} maxLength={100} onChange={event => { setListQuery(event.target.value); setListPage(0); }} />
        {loading ? <p className="text-sm text-muted-foreground">Loading decisions...</p> : items.length === 0 ? <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground"><BookOpenCheck className="mb-3 size-5" /><p>No decisions yet.</p>{props.canWrite && <p className="mt-1">Create a draft to record your first decision.</p>}</div> :
          <ul className="divide-y rounded-lg border bg-card">{items.map((item) => <li key={item.id}><button type="button" disabled={busy} onClick={() => void open(item.id)} aria-current={selected?.id === item.id ? "true" : undefined} className={`w-full px-4 py-4 text-left hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring ${selected?.id === item.id ? "bg-muted" : ""}`}><span className="block truncate font-medium">{item.title || "Untitled draft"}</span><span className="mt-1 block text-xs text-muted-foreground">{item.status === "DRAFT" ? "Draft" : item.status === "DECIDED" ? "Decided" : "Superseded"} · {item.owner?.name || "No owner"}</span></button></li>)}</ul>}
        <div className="mt-3 flex gap-2"><Button type="button" variant="outline" size="sm" disabled={listPage === 0} onClick={() => setListPage(listPage - 1)}>Previous</Button><Button type="button" variant="outline" size="sm" disabled={items.length < 100} onClick={() => setListPage(listPage + 1)}>Next</Button></div>
      </section>
      <section ref={detailsRef} className="min-w-0 scroll-mt-20" aria-label="Decision details">
        {selected ? <DecisionEditor key={`${selected.id}:${selected.version}`} decision={selected} items={items} {...props} onSaved={async (id) => { await loadList(); await open(id); }} onReload={() => void open(selected.id)} onOpen={open} /> : <div className="flex min-h-64 flex-col justify-center rounded-lg border bg-card p-8"><h2 className="text-xl font-semibold">Capture the reasoning</h2><p className="mt-2 max-w-md text-sm text-muted-foreground">Select a decision to see its context and related work{props.canWrite ? ", or create a draft to get started." : "."}</p></div>}
      </section>
    </div>
  </div>;
}

function DecisionEditor({ decision, canWrite, members, onSaved, onReload, onOpen }: Props & { decision: Decision; items: Decision[]; onSaved: (id: string) => Promise<void>; onReload: () => void; onOpen: (id: string) => Promise<void> }) {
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
  const editable = canWrite && decision.status !== "SUPERSEDED";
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
  return <div className="space-y-6 rounded-lg border bg-card p-5 sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"><div><p className="text-sm text-muted-foreground">Decision record</p><h2 className="mt-1 text-xl font-semibold">{decision.title || "Untitled draft"}</h2></div><Badge variant="outline">{decision.status === "DRAFT" ? "Draft" : decision.status === "DECIDED" ? "Decided" : "Superseded"}</Badge></div>
    {decision.status === "SUPERSEDED" && <div className="rounded-md bg-muted p-3 text-sm text-muted-foreground"><p>This decision has been superseded and can no longer be edited.</p>{decision.replacement && <button type="button" className="mt-2 text-primary underline" onClick={() => void onOpen(decision.replacement!.replacementId)}>Open replacement decision</button>}</div>}
    <fieldset disabled={!editable || busy} className="space-y-5 disabled:opacity-80">
      <div className="space-y-1.5"><label htmlFor="decision-title" className="text-sm font-medium">Title</label><Input id="decision-title" value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} placeholder="What was decided?" /></div>
      <div className="space-y-1.5"><label htmlFor="decision-question" className="text-sm font-medium">Question</label><textarea id="decision-question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={4000} rows={2} className={fieldClass} placeholder="What question needed an answer?" /></div>
      <div className="space-y-1.5"><label htmlFor="decision-context" className="text-sm font-medium">Context</label><textarea id="decision-context" value={context} onChange={(event) => setContext(event.target.value)} maxLength={20000} rows={3} className={fieldClass} placeholder="What led to this decision?" /></div>
      <div className="space-y-1.5"><label htmlFor="decision-alternatives" className="text-sm font-medium">Alternatives considered</label><textarea id="decision-alternatives" value={alternatives} onChange={(event) => setAlternatives(event.target.value)} rows={3} className={fieldClass} placeholder="One alternative per line" /><p className="text-xs text-muted-foreground">Enter each alternative on a separate line.</p></div>
      <div className="space-y-1.5"><label htmlFor="decision-outcome" className="text-sm font-medium">Decision</label><textarea id="decision-outcome" value={outcome} onChange={(event) => setOutcome(event.target.value)} maxLength={10000} rows={3} className={fieldClass} placeholder="What did the team choose?" /></div>
      <div className="space-y-1.5"><label htmlFor="decision-rationale" className="text-sm font-medium">Rationale</label><textarea id="decision-rationale" value={rationale} onChange={(event) => setRationale(event.target.value)} maxLength={20000} rows={3} className={fieldClass} placeholder="Why was this option chosen?" /></div>
      <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1.5"><label htmlFor="decision-owner" className="text-sm font-medium">Owner</label><select id="decision-owner" className={fieldClass} value={ownerId} onChange={(event) => setOwnerId(event.target.value)}><option value="">Select an owner</option>{ownerId && !members.some((member) => member.id === ownerId) && <option value={ownerId}>Former member — choose a current owner</option>}{members.map((member) => <option key={member.id} value={member.id}>{member.name || member.email}</option>)}</select></div><div className="space-y-1.5"><label htmlFor="decision-review" className="text-sm font-medium">Review date</label><Input id="decision-review" type="date" value={reviewDate} onChange={(event) => setReviewDate(event.target.value)} /></div></div>
      <div className="space-y-1.5"><label htmlFor="decision-effective" className="text-sm font-medium">Effective date</label><Input id="decision-effective" type="date" value={effectiveDate} onChange={(event) => setEffectiveDate(event.target.value)} /></div>
      <fieldset className="space-y-2"><legend className="text-sm font-medium">Participants</legend>{members.map((member) => <label key={member.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={participants.includes(member.id)} onChange={() => toggle(participants, setParticipants, member.id)} />{member.name || member.email}</label>)}{participants.filter((id) => !members.some((member) => member.id === id)).map((id) => <label key={id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked onChange={() => toggle(participants, setParticipants, id)} />Former member (remove to save)</label>)}</fieldset>
      <ResourcePicker kind="task" label="Related tasks" selected={taskIds} initial={decision.links.flatMap(link => link.task ? [link.task] : [])} onChange={setTaskIds} />
      <ResourcePicker kind="document" label="Related documents" selected={documentIds} initial={decision.links.flatMap(link => link.document ? [link.document] : [])} onChange={setDocumentIds} />
    </fieldset>
    {decision.links.length > 0 && <div className="space-y-2 border-t pt-4"><h3 className="text-sm font-medium">Open linked work</h3><ul className="space-y-1 text-sm">{decision.links.map((link) => link.task ? <li key={`t-${link.task.id}`}><Link className="text-primary underline" href={`/dashboard/tasks?task=${encodeURIComponent(link.task.id)}`}>{link.task.title}</Link></li> : link.document ? <li key={`d-${link.document.id}`}><Link className="text-primary underline" href={`/dashboard/documents/${encodeURIComponent(link.document.id)}`}>{link.document.title}</Link></li> : null)}</ul></div>}
    {error && <p role="alert" className="text-sm text-destructive">{error} {error.includes("reload") && <button type="button" className="underline" onClick={onReload}>Reload decision</button>}</p>}
    {editable && <div className="flex flex-wrap gap-2 border-t pt-4"><Button onClick={() => void save()} disabled={busy}>Save changes</Button>{decision.status === "DRAFT" && <Button variant="outline" onClick={() => void save("DECIDED")} disabled={busy}>Mark decided</Button>}</div>}
    {editable && decision.status === "DECIDED" && <div className="space-y-2 border-t pt-4"><ResourcePicker kind="decision" label="Replace this decision" selected={replacementId ? [replacementId] : []} initial={[]} excludeId={decision.id} single onChange={(ids) => setReplacementId(ids[0] || "")} /><Button variant="outline" disabled={busy || !replacementId} onClick={() => void save("SUPERSEDED")}>Mark superseded</Button></div>}
    {decision.revisions && <div className="space-y-2 border-t pt-4"><h3 className="text-sm font-medium">History</h3><ul className="space-y-2 text-sm text-muted-foreground">{decision.revisions.map((revision) => <li key={revision.id}>{revision.actor.name || "A workspace member"} · {revision.action === "CREATED" ? "created this decision" : revision.action === "UPDATED" ? "updated this decision" : revision.action === "STATUS_DECIDED" ? "marked it decided" : "marked it superseded"} · {new Date(revision.createdAt).toLocaleString()}</li>)}</ul></div>}
  </div>;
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
  return <fieldset className="space-y-2"><legend className="text-sm font-medium">{label}</legend><label className="block text-xs text-muted-foreground" htmlFor={`search-${kind}`}>Search {label.toLowerCase()}</label><Input id={`search-${kind}`} value={query} maxLength={100} onChange={event => { setQuery(event.target.value); setPage(0); }} />{error && <p role="alert" className="text-sm text-destructive">{error}</p>}{visible.map(item => <label key={item.id} className="flex items-center gap-2 text-sm"><input type={single ? 'radio' : 'checkbox'} name={single ? 'replacement' : undefined} checked={selected.includes(item.id)} onChange={() => onChange(single ? [item.id] : selected.includes(item.id) ? selected.filter(id => id !== item.id) : [...selected, item.id])} />{item.title || 'Untitled'}</label>)}<div className="flex gap-2"><Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button type="button" variant="outline" size="sm" disabled={!hasMore} onClick={() => setPage(page + 1)}>Next</Button></div></fieldset>;
}
