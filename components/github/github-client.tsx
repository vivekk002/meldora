"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, GitFork, Github, LockKeyhole, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Repository = { id: string; name: string; private: boolean; selected: boolean };
type Installation = { id: string; account: string; repositories: Repository[] };
type State = { authorized: boolean; isAdmin: boolean; canWrite?: boolean; needsAttention?: boolean; login?: string; installations?: Installation[] };
type Pull = { number: number; title: string; state: string; url: string; links: { id: string; decision: { id: string; title: string } | null; task: { id: string; title: string } | null }[] };
type Option = { id: string; title: string };
type Reference = { id: string; title: string; detail: string; url: string | null };
type Tab = "pull-requests" | "issues" | "deployments";
type Props = { appSlug: string; view?: "connected" | "add" | "detail"; repositoryId?: string };

const tabs: { id: Tab; label: string }[] = [
  { id: "pull-requests", label: "Pull requests" },
  { id: "issues", label: "Issues" },
  { id: "deployments", label: "Deployments" },
];

async function request(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: "no-store", ...init });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || "Could not complete the request. Please try again.");
  return body;
}

export default function GitHubClient({ appSlug, view = "connected", repositoryId }: Props) {
  const router = useRouter();
  const [data, setData] = useState<State | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("pull-requests");
  const [pulls, setPulls] = useState<Pull[] | null>(null);
  const [references, setReferences] = useState<Reference[] | null>(null);
  const [detailError, setDetailError] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [options, setOptions] = useState<Option[]>([]);
  const [targetType, setTargetType] = useState<"task" | "decision">("task");
  const [targetId, setTargetId] = useState("");
  const [targetQuery, setTargetQuery] = useState("");
  const [targetPage, setTargetPage] = useState(0);
  const [targetHasMore, setTargetHasMore] = useState(false);
  const [search, setSearch] = useState("");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await request("/api/v1/integrations/github")); }
    catch (err) { setData(null); setError(err instanceof Error ? err.message : "Unable to load GitHub access."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get("github");
    if (status === "failed" || status === "invalid") {
      setError("GitHub authorization could not be completed. Please connect again.");
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const installations = data?.installations ?? [];
  const allRepositories = installations.flatMap((installation) => installation.repositories.map((repo) => ({ ...repo, installationId: installation.id, account: installation.account })));
  const selected = allRepositories.filter((repo) => repo.selected);
  const repository = selected.find((repo) => repo.id === repositoryId);
  const repositoryAvailable = Boolean(repository);
  const query = search.trim().toLocaleLowerCase();
  const filteredInstallations = installations.map((installation) => ({ ...installation, repositories: installation.repositories.filter((repo) => repo.name.toLocaleLowerCase().includes(query)) })).filter((installation) => !query || installation.repositories.length > 0);

  useEffect(() => {
    if (view !== "detail" || !repositoryId || !repositoryAvailable) return;
    const controller = new AbortController();
    setDetailLoading(true); setDetailError(""); setPulls(null); setReferences(null);
    const params = new URLSearchParams({ repositoryId, ...(tab === "pull-requests" ? {} : { type: tab }) });
    const url = tab === "pull-requests" ? `/api/v1/integrations/github/pull-requests?${params}` : `/api/v1/integrations/github/references?${params}`;
    void request(url, { signal: controller.signal }).then((body) => {
      if (tab === "pull-requests") setPulls(body.pulls); else setReferences(body.items);
    }).catch((err) => { if (!controller.signal.aborted) setDetailError(err instanceof Error ? err.message : "Unable to load repository details."); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [view, repositoryId, repositoryAvailable, tab, refreshKey]);

  useEffect(() => {
    if (view !== "detail" || !repositoryId || !repositoryAvailable || !data?.canWrite || tab !== "pull-requests") return;
    const controller = new AbortController();
    setOptions([]); setTargetId("");
    const params = new URLSearchParams({ kind: targetType === "task" ? "task" : "linkable-decision", q: targetQuery, page: String(targetPage) });
    void request(`/api/v1/decisions/options?${params}`, { signal: controller.signal })
      .then((result: { items: Option[]; hasMore: boolean }) => { if (!controller.signal.aborted) { setOptions(result.items); setTargetHasMore(result.hasMore); } })
      .catch(() => { if (!controller.signal.aborted) setDetailError("Unable to load workspace items for linking."); });
    return () => controller.abort();
  }, [view, repositoryId, repositoryAvailable, data?.canWrite, tab, targetType, targetQuery, targetPage, refreshKey]);

  async function authorize() {
    setBusy("auth"); setError("");
    try { const body = await request("/api/v1/integrations/github/authorize", { method: "POST" }); window.location.assign(body.url); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to connect GitHub."); setBusy(""); }
  }
  async function connect(installationId: string, repo: Repository) {
    setBusy(repo.id); setError("");
    try {
      await request("/api/v1/integrations/github", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ installationId, repositoryIds: [repo.id] }) });
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to connect repository."); }
    finally { setBusy(""); }
  }
  async function disconnect(repo: Repository) {
    if (!window.confirm(`Disconnect ${repo.name} from this workspace?\n\nIts GitHub activity and links will no longer be available in this workspace while disconnected. The GitHub App will remain installed on GitHub.`)) return;
    setBusy(repo.id); setError("");
    try {
      await request("/api/v1/integrations/github", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ repositoryId: repo.id }) });
      router.push("/dashboard/github"); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to disconnect repository."); setBusy(""); }
  }
  async function linkPull(number: number) {
    if (!repositoryId || !targetId) return;
    setBusy(`pull-${number}`); setDetailError("");
    try {
      await request("/api/v1/integrations/github/pull-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ repositoryId, number, type: targetType, targetId }) });
      setRefreshKey((value) => value + 1);
    } catch (err) { setDetailError(err instanceof Error ? err.message : "Unable to link pull request."); }
    finally { setBusy(""); }
  }

  function navigateTabs(event: React.KeyboardEvent, index: number) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    setTab(tabs[next].id); tabRefs.current[next]?.focus();
  }

  return <div className="mx-auto w-full max-w-5xl space-y-7">
    {view !== "connected" && <Link href="/dashboard/github" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Connected repositories</Link>}
    <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
      <div className="min-w-0"><p className="text-sm text-muted-foreground">GitHub</p><h1 className="mt-1 break-words text-3xl font-medium">{view === "connected" ? "Connected repositories" : view === "add" ? "Add a repository" : repository?.name || "Repository details"}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{view === "connected" ? "Repositories connected to this workspace and accessible to your GitHub account." : view === "add" ? "Choose a repository to connect to this workspace." : "Explore repository activity and link pull requests to your work."}</p></div>
      {view === "connected" && data?.authorized && data.isAdmin && <Button asChild><Link href="/dashboard/github/add"><Plus className="size-4" /> Add repository</Link></Button>}
      {view === "detail" && repository && data?.isAdmin && <Button variant="outline" disabled={Boolean(busy)} onClick={() => void disconnect(repository)}>{busy === repository.id ? "Disconnecting..." : "Disconnect repository"}</Button>}
    </header>
    {error && <div role="alert" className="rounded-md border border-destructive/30 p-4 text-sm text-destructive">{error} <button type="button" onClick={() => void load()} className="underline">Try again</button>{!data && view === "connected" && <> <button type="button" onClick={() => void authorize()} disabled={Boolean(busy)} className="ml-2 underline">Reconnect GitHub</button></>}</div>}
    {loading ? <p role="status" className="text-sm text-muted-foreground">Checking GitHub access...</p> : data && <>
      {view === "connected" && <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card px-5 py-4" aria-label="GitHub account"><div className="flex items-start gap-3"><Github className="mt-0.5 size-5 text-muted-foreground" /><div><h2 className="text-sm font-medium">Your GitHub account</h2><p className="mt-1 text-sm text-muted-foreground">{data.authorized ? `Connected as ${data.login}` : "Connect your account to view repositories you can access."}</p></div></div><Button onClick={() => void authorize()} disabled={Boolean(busy)} variant={data.authorized ? "outline" : "default"}>{busy === "auth" ? "Connecting..." : data.authorized ? "Reconnect GitHub" : "Connect GitHub"}</Button></section>}
      {data.authorized && data.needsAttention && view === "connected" && <div role="status" className="rounded-lg border bg-muted/40 p-4 text-sm"><p className="font-medium">Some repository connections need attention</p><p className="mt-1 text-muted-foreground">A connection may be unavailable or your GitHub account may no longer have access. Check your GitHub App installation and repository access, then refresh this page.</p></div>}
      {!data.authorized && view !== "connected" && <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">Connect your GitHub account from the <Link href="/dashboard/github" className="text-primary underline">repositories page</Link> first.</div>}
      {data.authorized && view === "connected" && <section><div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="font-medium">Repositories</h2><span className="text-sm text-muted-foreground">{selected.length} connected</span></div>{selected.length === 0 ? <div className="rounded-lg border border-dashed p-8"><GitFork className="mb-4 size-5 text-muted-foreground" /><h3 className="font-medium">No repositories to show</h3><p className="mt-2 max-w-md text-sm text-muted-foreground">{data.isAdmin ? "Add a repository to bring pull requests, issues and deployments into this workspace." : "An admin can connect repositories. You’ll see the ones your GitHub account can access."}</p>{data.isAdmin && <Button asChild variant="outline" className="mt-4"><Link href="/dashboard/github/add"><Plus className="size-4" /> Add repository</Link></Button>}</div> : <ul className="divide-y rounded-lg border bg-card">{selected.map((repo) => <li key={repo.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"><RepositoryLabel repo={repo} /><Button variant="outline" size="sm" asChild><Link href={`/dashboard/github/${encodeURIComponent(repo.id)}`}>View details <ArrowUpRight className="size-4" /></Link></Button></li>)}</ul>}</section>}
      {data.authorized && view === "add" && (data.isAdmin ? <section>
        <div className="mb-4"><h2 className="font-medium">Available repositories</h2><p className="mt-1 text-sm text-muted-foreground">Repositories available to your GitHub account through the installed app.</p></div>
        {installations.length > 0 && <div className="mb-5 max-w-md"><label htmlFor="repository-search" className="text-sm font-medium">Search repositories</label><Input id="repository-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by owner or repository" className="mt-2" /></div>}
        {installations.length === 0 ? <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No GitHub App installations found. {appSlug && <a className="text-primary underline" href={`https://github.com/apps/${encodeURIComponent(appSlug)}/installations/new`} target="_blank" rel="noreferrer">Install the GitHub app</a>} and refresh this page.</div> : filteredInstallations.length === 0 ? <p role="status" className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No repositories match your search.</p> : filteredInstallations.map((installation) => <div key={installation.id} className="mb-6"><h3 className="mb-2 text-sm font-medium text-muted-foreground">{installation.account}</h3>{installation.repositories.length === 0 ? <p className="rounded-lg border p-5 text-sm text-muted-foreground">No accessible repositories in this installation.</p> : <ul className="divide-y rounded-lg border bg-card">{installation.repositories.map((repo) => <li key={repo.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"><RepositoryLabel repo={repo} />{repo.selected ? <span className="text-sm text-muted-foreground">Connected</span> : <Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => void connect(installation.id, repo)}>{busy === repo.id ? "Connecting..." : "Connect"}</Button>}</li>)}</ul>}</div>)}
      </section> : <p className="rounded-lg border p-6 text-sm text-muted-foreground">Only workspace admins can connect repositories.</p>)}
      {data.authorized && view === "detail" && (!repository ? <div className="rounded-lg border border-dashed p-8"><h2 className="font-medium">Repository unavailable</h2><p className="mt-2 text-sm text-muted-foreground">It may be disconnected, the GitHub App installation may be unavailable, or your GitHub account may no longer have access.</p><Link href="/dashboard/github" className="mt-4 inline-block text-sm text-primary underline">Return to repositories</Link></div> : <section>
        <div className="mb-6 flex flex-wrap items-center gap-x-8 gap-y-3 rounded-lg border bg-card px-5 py-4" aria-label="Repository overview"><div><p className="text-xs text-muted-foreground">Workspace connection</p><p className="mt-1 text-sm font-medium">Connected</p></div><div><p className="text-xs text-muted-foreground">Visibility</p><p className="mt-1 text-sm font-medium">{repository.private ? "Private" : "Public"}</p></div><div><p className="text-xs text-muted-foreground">GitHub account access</p><p className="mt-1 text-sm font-medium">Verified</p></div></div>
        <div role="tablist" aria-label="Repository details" className="flex gap-6 overflow-x-auto border-b">{tabs.map((item, index) => <button key={item.id} ref={(node) => { tabRefs.current[index] = node; }} type="button" role="tab" id={`tab-${item.id}`} aria-selected={tab === item.id} aria-controls={`panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1} onClick={() => setTab(item.id)} onKeyDown={(event) => navigateTabs(event, index)} className="shrink-0 border-b-2 border-transparent px-1 pb-3 text-sm text-muted-foreground hover:text-foreground aria-selected:border-primary aria-selected:font-medium aria-selected:text-foreground focus-visible:outline-2 focus-visible:outline-ring">{item.label}</button>)}</div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0} className="pt-6">
          <div className="mb-4"><h2 className="text-lg font-medium">{tabs.find((item) => item.id === tab)?.label}</h2><p className="mt-1 text-sm text-muted-foreground">Showing up to 50 recent results.</p></div>
          {detailError && <div role="alert" className="mb-4 rounded-md border border-destructive/30 p-3 text-sm text-destructive">{detailError} <button type="button" className="underline" onClick={() => setRefreshKey((value) => value + 1)}>Try again</button></div>}
          {tab === "pull-requests" && data.canWrite && <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg bg-muted/50 p-4"><label className="space-y-1 text-sm"><span className="block text-muted-foreground">Link pull requests to</span><select value={targetType} onChange={(event) => { setTargetType(event.target.value as "task" | "decision"); setTargetPage(0); }} className="rounded-md border bg-background px-3 py-2"><option value="task">Task</option><option value="decision">Decision</option></select></label><label className="space-y-1 text-sm"><span className="block text-muted-foreground">Search items</span><Input value={targetQuery} maxLength={100} onChange={(event) => { setTargetQuery(event.target.value); setTargetPage(0); }} /></label><label className="min-w-48 flex-1 space-y-1 text-sm"><span className="block text-muted-foreground">Workspace item</span><select value={targetId} onChange={(event) => setTargetId(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2"><option value="">Select an item</option>{options.map((option) => <option key={option.id} value={option.id}>{option.title || "Untitled"}</option>)}</select></label><Button type="button" size="sm" variant="outline" disabled={targetPage === 0} onClick={() => setTargetPage((value) => value - 1)}>Previous</Button><Button type="button" size="sm" variant="outline" disabled={!targetHasMore} onClick={() => setTargetPage((value) => value + 1)}>Next</Button></div>}
          {detailLoading ? <p role="status" className="py-4 text-sm text-muted-foreground">Loading {tab === "pull-requests" ? "pull requests" : tab}...</p> : !detailError && tab === "pull-requests" && pulls && (pulls.length === 0 ? <EmptyDetails label="pull requests" /> : <ul className="divide-y rounded-lg border bg-card">{pulls.map((pull) => <li key={pull.number} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"><div className="min-w-0"><a href={pull.url} target="_blank" rel="noreferrer" className="break-words text-sm font-medium text-primary underline underline-offset-4">#{pull.number} {pull.title}</a><p className="mt-1 text-xs text-muted-foreground">{pull.state}</p>{pull.links.map((link) => {
            const target = link.task ?? link.decision;
            if (!target) return null;
            const href = link.task ? `/dashboard/tasks?task=${encodeURIComponent(target.id)}` : `/dashboard/decisions?decision=${encodeURIComponent(target.id)}`;
            return <p key={link.id} className="mt-1 text-sm text-muted-foreground">Linked to {link.task ? "task: " : "decision: "}<Link href={href} className="text-primary underline underline-offset-4">{target.title || "Untitled"}</Link></p>;
          })}{pull.links.length > 0 && <Link href="/dashboard/timeline" className="mt-2 inline-block text-sm text-primary underline underline-offset-4">View workspace timeline</Link>}</div>{data.canWrite && <Button size="sm" variant="outline" disabled={!targetId || Boolean(busy)} onClick={() => void linkPull(pull.number)}>{busy === `pull-${pull.number}` ? "Linking..." : "Link"}</Button>}</li>)}</ul>)}
          {!detailLoading && !detailError && tab !== "pull-requests" && references && (references.length === 0 ? <EmptyDetails label={tab} /> : <ul className="divide-y rounded-lg border bg-card">{references.map((item) => <li key={item.id} className="px-5 py-4 text-sm">{item.url ? <a className="break-words font-medium text-primary underline underline-offset-4" href={item.url} target="_blank" rel="noreferrer">{item.title}</a> : <span className="font-medium">{item.title}</span>} <span className="text-muted-foreground"> · {item.detail}</span></li>)}</ul>)}
        </div>
      </section>)}
    </>}
  </div>;
}

function RepositoryLabel({ repo }: { repo: Repository }) {
  return <div className="flex min-w-0 items-start gap-3"><GitFork className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div className="min-w-0"><p className="break-all text-sm font-medium">{repo.name}</p><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{repo.private ? <><LockKeyhole className="size-3" /> Private</> : "Public"}</p></div></div>;
}

function EmptyDetails({ label }: { label: string }) {
  return <div className="rounded-lg border border-dashed p-8 text-sm text-muted-foreground">No {label} found for this repository.</div>;
}
