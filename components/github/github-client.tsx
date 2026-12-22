"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, GitFork, Github, LockKeyhole, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LinkedRecordRow } from "@/components/dashboard/linked-record-row";
import { trackFunnelEvent } from "@/lib/analytics";

type Repository = { id: string; name: string; private: boolean; selected: boolean };
type Installation = { id: string; account: string; repositories: Repository[] };
type State = { authorized: boolean; isAdmin: boolean; canWrite?: boolean; needsAttention?: boolean; login?: string; installations?: Installation[] };
type Pull = { number: number; title: string; state: string; url: string; links: { id: string; canUnlink: boolean; decision: { id: string; title: string; status?: string } | null; task: { id: string; title: string; status?: string } | null }[] };
type Option = { id: string; title: string };
type Reference = { tasks?: Option[]; id: string; title: string; detail: string; url: string | null };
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
  const [accountNotice, setAccountNotice] = useState("");
  const [authorizationError, setAuthorizationError] = useState("");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("pull-requests");
  const params = useSearchParams();
  const lookup = params?.get("pull") ?? "";
  const workspaceLinks = params?.get("scope") === "workspace";
  const pageText = params?.get("page") ?? "1";
  const pullPage = /^\d{1,4}$/.test(pageText) ? Math.max(1, Number(pageText)) : 1;
  const [morePulls, setMorePulls] = useState(false);
  function showPulls(input: string, page = 1) {
    const query = new URLSearchParams();
    if (input.trim()) query.set("pull", input.trim());
    else if (page > 1) query.set("page", String(page));
    window.history.pushState(null, "", window.location.pathname + (query.size ? "?" + query : ""));
  }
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
    if (status === "failed" || status === "invalid" || status === "account_in_use") {
      setAuthorizationError(status === "invalid" ? "The GitHub authorization session expired or could not be verified. Start again from this page." : status === "account_in_use" ? "This GitHub account is already connected to another Meldora account. Sign in to that account and disconnect GitHub before connecting it here. If you cannot access that account, contact Meldora support." : "GitHub authorization could not be completed. Check the authorization request on GitHub and try again.");
      window.history.replaceState(null, "", window.location.pathname);
    } else if (status === "connected") {
      setAccountNotice("GitHub account connected. A workspace admin can now add accessible repositories.");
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
    if (tab === "pull-requests") {
      if (workspaceLinks) params.set("scope", "workspace");
      if (lookup) params.set("pull", lookup);
      else params.set("page", String(pullPage));
    }
    const url = tab === "pull-requests" ? `/api/v1/integrations/github/pull-requests?${params}` : `/api/v1/integrations/github/references?${params}`;
    void request(url, { signal: controller.signal }).then((body) => {
      if (controller.signal.aborted) return;
      if (tab === "pull-requests") { setPulls(body.pulls); setMorePulls(body.hasMore); }
      else setReferences(body.items);
    }).catch((err) => { if (!controller.signal.aborted) setDetailError(err instanceof Error ? err.message : "Unable to load repository details."); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [view, repositoryId, repositoryAvailable, tab, refreshKey, lookup, pullPage, workspaceLinks]);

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
    setBusy("auth"); setError(""); setAuthorizationError(""); setAccountNotice("");
    try { const body = await request("/api/v1/integrations/github/authorize", { method: "POST" }); window.location.assign(body.url); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to connect GitHub."); setBusy(""); }
  }
  async function disconnectAccount() {
    if (!window.confirm("Disconnect your GitHub account from Meldora?\n\nYour saved GitHub credentials will be removed from Meldora. Shared workspace repository connections and the GitHub App installation will remain.")) return;
    setBusy("disconnect-account"); setError(""); setAccountNotice("");
    try {
      await request("/api/v1/integrations/github/account", { method: "DELETE" });
      setData(null);
      setAccountNotice("Your GitHub account was disconnected from Meldora. To revoke the app’s authorization on GitHub, use your GitHub settings.");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to disconnect GitHub."); }
    finally { setBusy(""); }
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
      trackFunnelEvent("activation_milestone", { kind: "github_pr" });
      setRefreshKey((value) => value + 1);
    } catch (err) { setDetailError(err instanceof Error ? err.message : "Unable to link pull request."); }
    finally { setBusy(""); }
  }

  async function unlink(linkId: string, title: string) {
    if (!repositoryId || !window.confirm(`Remove the link to “${title}”? Both records will be kept.`)) return;
    setBusy(linkId); setDetailError("");
    try {
      await request("/api/v1/integrations/github/pull-requests", {
        method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ repositoryId, linkId }),
      });
      setRefreshKey(value => value + 1);
    } catch (error) { setDetailError(error instanceof Error ? error.message : "Could not remove this link."); }
    finally { setBusy(""); }
  }

  function navigateTabs(event: React.KeyboardEvent, index: number) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    setTab(tabs[next].id); tabRefs.current[next]?.focus();
  }

  return <div className="flex w-full max-w-7xl min-w-0 flex-col gap-5">
    {view !== "connected" && <Link href="/dashboard/github" className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Connected repositories</Link>}
    <header className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0"><p className="text-xs font-medium text-muted-foreground">GitHub</p><h1 className="mt-0.5 break-words text-balance text-2xl font-semibold tracking-tight">{view === "connected" ? "Connected repositories" : view === "add" ? "Add a repository" : repository?.name || "Repository details"}</h1><p className="mt-1 max-w-2xl text-pretty text-sm text-muted-foreground">{view === "connected" ? "Repositories connected to this workspace and accessible to your GitHub account." : view === "add" ? "Choose a repository to connect to this workspace." : "Explore repository activity and link pull requests to your work."}</p></div>
      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        {view !== "detail" && <Button asChild size="sm" variant="ghost" className="h-9 text-xs text-muted-foreground"><Link href="/dashboard/github/guide">Setup guide</Link></Button>}
        {view === "connected" && data?.authorized && data.isAdmin && <Button asChild size="sm" className="h-9"><Link href="/dashboard/github/add"><Plus className="size-4" /> Add repository</Link></Button>}
        {view === "detail" && repository && data?.isAdmin && <Button size="sm" className="h-9" variant="outline" disabled={Boolean(busy)} onClick={() => void disconnect(repository)}>{busy === repository.id ? "Disconnecting..." : "Disconnect repository"}</Button>}
      </div>
    </header>
    {authorizationError && <div role="alert" className="rounded-md border border-destructive/30 p-4 text-sm text-destructive">{authorizationError} <button type="button" onClick={() => void authorize()} disabled={Boolean(busy)} className="underline">Connect GitHub</button></div>}
    {error && <div role="alert" className="rounded-md border border-destructive/30 p-4 text-sm text-destructive">{error} <button type="button" onClick={() => void load()} className="underline">Try again</button>{!data && view === "connected" && <> <button type="button" onClick={() => void authorize()} disabled={Boolean(busy)} className="ml-2 underline">Reconnect GitHub</button> <button type="button" onClick={() => void disconnectAccount()} disabled={Boolean(busy)} className="ml-2 underline">Disconnect GitHub</button></>}</div>}
    {accountNotice && <p role="status" className="rounded-md border border-border p-4 text-sm">{accountNotice}{accountNotice.startsWith("Your GitHub account was disconnected") && <> <a href="https://docs.github.com/en/apps/using-github-apps/reviewing-and-revoking-authorization-of-github-apps" target="_blank" rel="noreferrer" className="underline underline-offset-4">How to revoke authorization</a></>}</p>}
    {loading ? <p role="status" className="text-sm text-muted-foreground">Checking GitHub access...</p> : data && <>
      {view === "connected" && <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-4" aria-label="GitHub account"><div className="flex items-start gap-3"><Github className="mt-0.5 size-5 text-muted-foreground" /><div><h2 className="text-sm font-medium">Your GitHub account</h2><p className="mt-1 text-sm text-muted-foreground">{data.authorized ? `Connected as ${data.login}` : "Connect your GitHub account to verify which repositories you can access. This is separate from signing in to Meldora."}</p></div></div><div className="flex flex-wrap gap-2"><Button onClick={() => void authorize()} disabled={Boolean(busy)} variant={data.authorized ? "outline" : "default"}>{busy === "auth" ? "Connecting..." : data.authorized ? "Reconnect GitHub" : "Connect GitHub"}</Button>{data.authorized && <Button onClick={() => void disconnectAccount()} disabled={Boolean(busy)} variant="outline">{busy === "disconnect-account" ? "Disconnecting..." : "Disconnect GitHub"}</Button>}</div></section>}
      {!data.authorized && view === "connected" && <GitHubSetupGuide isAdmin={data.isAdmin} />}
      {data.authorized && data.needsAttention && view === "connected" && <div role="status" className="rounded-xl border border-border bg-card p-4 text-sm"><p className="font-medium">Some repository connections need attention</p><p className="mt-1 text-muted-foreground">A connection may be unavailable or your GitHub account may no longer have access. Check the app installation and selected repositories on GitHub, or ask the organization owner for access.</p><div className="mt-3 flex flex-wrap gap-x-4 gap-y-2"><a href="https://github.com/settings/installations" target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">Manage GitHub installations</a><button type="button" onClick={() => void load()} className="text-primary underline underline-offset-4">Refresh access</button></div></div>}
      {!data.authorized && view !== "connected" && <div className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">Connect your GitHub account from the <Link href="/dashboard/github" className="text-primary underline">repositories page</Link> first.</div>}
      {data.authorized && view === "connected" && <section><div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="font-medium">Repositories</h2><span className="text-sm tabular-nums text-muted-foreground">{selected.length} connected</span></div>{selected.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-card p-6"><GitFork className="mb-3 size-5 text-muted-foreground" /><h3 className="font-medium">No repositories to show</h3><p className="mt-2 max-w-md text-sm text-muted-foreground">{data.isAdmin ? "Add a repository to bring pull requests, issues and deployments into this workspace." : "An admin can connect repositories. You’ll see the ones your GitHub account can access."}</p>{data.isAdmin && <Button asChild variant="outline" className="mt-4"><Link href="/dashboard/github/add"><Plus className="size-4" /> Add repository</Link></Button>}</div> : <ul className="divide-y rounded-xl border border-border bg-card">{selected.map((repo) => <li key={repo.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"><RepositoryLabel repo={repo} /><Button variant="outline" size="sm" asChild><Link href={`/dashboard/github/${encodeURIComponent(repo.id)}`}>View details <ArrowUpRight className="size-4" /></Link></Button></li>)}</ul>}</section>}
      {data.authorized && view === "add" && (data.isAdmin ? <section>
        <div className="mb-4"><h2 className="font-medium">Available repositories</h2><p className="mt-1 text-sm text-muted-foreground">Choose a repository available to both your GitHub account and the installed app. Connecting it makes it available in this workspace to members who also have GitHub access.</p></div>
        {installations.length > 0 && <div className="mb-5 max-w-md"><label htmlFor="repository-search" className="text-sm font-medium">Search repositories</label><Input id="repository-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by owner or repository" className="mt-2" /></div>}
        {installations.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-card p-6 text-sm"><h3 className="font-medium">Install the Meldora GitHub App</h3><p className="mt-2 max-w-2xl leading-6 text-muted-foreground">Choose your personal account or an organization on GitHub, then allow the repositories you want to use. An organization owner may need to approve the installation. Return here and refresh access.</p><div className="mt-4 flex flex-wrap gap-3">{appSlug ? <Button asChild variant="outline"><a href={`https://github.com/apps/${encodeURIComponent(appSlug)}/installations/new`} target="_blank" rel="noreferrer">Install GitHub App <ArrowUpRight className="size-4" /></a></Button> : <p className="text-muted-foreground">The app installation link is not configured. Contact your Meldora administrator.</p>}<Button variant="outline" onClick={() => void load()}>Refresh access</Button></div></div> : filteredInstallations.length === 0 ? <p role="status" className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">No repositories match your search.</p> : filteredInstallations.map((installation) => <div key={installation.id} className="mb-6"><h3 className="mb-2 text-sm font-medium text-muted-foreground">{installation.account}</h3>{installation.repositories.length === 0 ? <div className="rounded-xl border border-border bg-card p-5 text-sm"><p className="text-muted-foreground">No repositories are available to both your account and this installation. Check that the app has been granted the repository and that your GitHub account can access it.</p><div className="mt-3 flex flex-wrap gap-x-4 gap-y-2"><a href="https://github.com/settings/installations" target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">Manage installations</a><button type="button" onClick={() => void load()} className="text-primary underline underline-offset-4">Refresh access</button></div></div> : <ul className="divide-y rounded-xl border border-border bg-card">{installation.repositories.map((repo) => <li key={repo.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"><RepositoryLabel repo={repo} />{repo.selected ? <span className="text-sm text-muted-foreground">Connected</span> : <Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => void connect(installation.id, repo)}>{busy === repo.id ? "Connecting..." : "Connect"}</Button>}</li>)}</ul>}</div>)}
      </section> : <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">Only workspace admins can connect repositories.</p>)}
      {data.authorized && view === "detail" && (!repository ? <div className="rounded-xl border border-dashed border-border bg-card p-6"><h2 className="font-medium">Repository unavailable</h2><p className="mt-2 text-sm text-muted-foreground">It may be disconnected, the GitHub App installation may be unavailable, or your GitHub account may no longer have access.</p><Link href="/dashboard/github" className="mt-4 inline-block text-sm text-primary underline">Return to repositories</Link></div> : <section>
        <div className="mb-6 flex flex-wrap items-center gap-x-8 gap-y-3 rounded-xl border border-border bg-card px-5 py-4" aria-label="Repository overview"><div><p className="text-xs text-muted-foreground">Workspace connection</p><p className="mt-1 text-sm font-medium">Connected</p></div><div><p className="text-xs text-muted-foreground">Visibility</p><p className="mt-1 text-sm font-medium">{repository.private ? "Private" : "Public"}</p></div><div><p className="text-xs text-muted-foreground">GitHub account access</p><p className="mt-1 text-sm font-medium">Verified</p></div></div>
        <div role="tablist" aria-label="Repository details" className="flex gap-6 overflow-x-auto border-b">{tabs.map((item, index) => <button key={item.id} ref={(node) => { tabRefs.current[index] = node; }} type="button" role="tab" id={`tab-${item.id}`} aria-selected={tab === item.id} aria-controls={`panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1} onClick={() => setTab(item.id)} onKeyDown={(event) => navigateTabs(event, index)} className="shrink-0 border-b-2 border-transparent px-1 pb-3 text-sm text-muted-foreground hover:text-foreground aria-selected:border-primary aria-selected:font-medium aria-selected:text-foreground focus-visible:outline-2 focus-visible:outline-ring">{item.label}</button>)}</div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0} className="pt-6">
          <div className="mb-4"><h2 className="text-lg font-medium">{tabs.find((item) => item.id === tab)?.label}</h2><p className="mt-1 text-sm text-muted-foreground">{tab !== "pull-requests" ? "Showing up to 50 recent results." : lookup ? "Showing the requested pull request." : `Page ${pullPage} · Up to 50 pull requests per page`}</p></div>
          {tab === "pull-requests" && (
            <form className="mb-4 flex flex-wrap items-end gap-2" onSubmit={(event) => {
              event.preventDefault();
              showPulls(String(new FormData(event.currentTarget).get("pull") ?? ""));
            }}>
              <label className="min-w-0 flex-[1_1_16rem] space-y-1 text-sm font-medium">Find a pull request
                <Input key={lookup} name="pull" defaultValue={lookup} maxLength={512} placeholder="#142 or GitHub pull request URL" />
              </label>
              <Button type="submit">Find</Button>
              {lookup && <Button variant="outline" type="button" onClick={() => showPulls("")}>Show recent</Button>}
            </form>
          )}
          {detailError && <div role="alert" className="mb-4 rounded-md border border-destructive/30 p-3 text-sm text-destructive">{detailError} <button type="button" className="underline" onClick={() => setRefreshKey((value) => value + 1)}>Try again</button></div>}
          {tab === "pull-requests" && workspaceLinks && <p className="mb-3 text-sm text-muted-foreground">Showing links across accessible projects. Switch projects to manage other links.</p>}
          {tab === "pull-requests" && data.canWrite && <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4"><div className="space-y-1 text-sm"><label htmlFor="github-target-type" className="block text-muted-foreground">Link pull requests to</label><Select value={targetType} onValueChange={(value) => { setTargetType(value as "task" | "decision"); setTargetId(""); setTargetPage(0); }}><SelectTrigger id="github-target-type" className="w-36"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="task">Task</SelectItem><SelectItem value="decision">Decision</SelectItem></SelectContent></Select></div><label className="space-y-1 text-sm"><span className="block text-muted-foreground">Search items</span><Input value={targetQuery} maxLength={100} onChange={(event) => { setTargetQuery(event.target.value); setTargetPage(0); }} /></label><div className="min-w-48 flex-1 space-y-1 text-sm"><label htmlFor="github-target-item" className="block text-muted-foreground">Current project item</label><Select value={targetId || "__none__"} onValueChange={(value) => setTargetId(value === "__none__" ? "" : value)}><SelectTrigger id="github-target-item" className="w-full"><SelectValue placeholder="Select an item" /></SelectTrigger><SelectContent><SelectItem value="__none__">Select an item</SelectItem>{options.map((option) => <SelectItem key={option.id} value={option.id}>{option.title || "Untitled"}</SelectItem>)}</SelectContent></Select></div>{(targetPage > 0 || targetHasMore) && <><Button type="button" size="sm" variant="outline" disabled={targetPage === 0} onClick={() => setTargetPage((value) => value - 1)}>Previous</Button><Button type="button" size="sm" variant="outline" disabled={!targetHasMore} onClick={() => setTargetPage((value) => value + 1)}>Next</Button></>}</div>}
          {detailLoading ? <p role="status" className="py-4 text-sm text-muted-foreground">Loading {tab === "pull-requests" ? "pull requests" : tab}...</p> : !detailError && tab === "pull-requests" && pulls && (pulls.length === 0 ? <EmptyDetails label="pull requests" /> : <ul className="divide-y rounded-xl border border-border bg-card">{pulls.map((pull) => <li key={pull.number} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><a href={pull.url} target="_blank" rel="noreferrer" className="break-words text-sm font-medium text-primary underline underline-offset-4"><span className="tabular-nums">#{pull.number}</span> {pull.title}</a><Badge variant={pull.state === "merged" ? "success" : pull.state === "open" ? "warning" : "outline"} className="capitalize">{pull.state}</Badge></div>{pull.links.length > 0 && <div className="mt-3 space-y-2">{pull.links.map((link) => {
            const item = link.task ?? link.decision;
            if (!item) return null;
            const kind = link.task ? "task" : "decision";
            return <div key={link.id} className="flex flex-wrap items-center gap-2">
              <LinkedRecordRow compact kind={kind} title={item.title} status={item.status} href={`/dashboard/${kind}s?${kind}=${encodeURIComponent(item.id)}`} />
              {link.canUnlink && <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => void unlink(link.id, item.title)}>Unlink</Button>}
            </div>;
          })}</div>}{pull.links.length > 0 && <Link href="/dashboard/timeline" className="mt-2.5 inline-block text-sm text-primary underline underline-offset-4">View workspace timeline</Link>}</div>{data.canWrite && <Button size="sm" variant="outline" disabled={!targetId || Boolean(busy)} onClick={() => void linkPull(pull.number)}>{busy === `pull-${pull.number}` ? "Linking..." : "Link"}</Button>}</li>)}</ul>)}
          {tab === "pull-requests" && !lookup && !detailLoading && (pullPage > 1 || (pulls && morePulls)) && (
            <nav aria-label="Pull request pages" className="mt-4 flex justify-between gap-2">
              <Button variant="outline" disabled={pullPage <= 1} onClick={() => showPulls("", pullPage - 1)}>Newer</Button>
              <Button variant="outline" disabled={!pulls || !morePulls || pullPage >= 9999} onClick={() => showPulls("", pullPage + 1)}>Older</Button>
            </nav>
          )}
          {!detailLoading && !detailError && tab !== "pull-requests"  && references && (references.length === 0 ? <EmptyDetails label={tab} /> : <ul className="divide-y rounded-xl border border-border bg-card">{references.map((item) => <li key={item.id} className="px-5 py-4 text-sm">{item.url ? <a className="break-words font-medium text-primary underline underline-offset-4" href={item.url} target="_blank" rel="noreferrer">{item.title}</a> : <span className="font-medium">{item.title}</span>} <span className="text-muted-foreground"> · {item.detail}</span>{item.tasks?.map(task => <Link key={task.id} className="mt-2 block break-words text-primary underline" href={`/dashboard/tasks?task=${encodeURIComponent(task.id)}`}>Task · {task.title}</Link>)}</li>)}</ul>)}
        </div>
      </section>)}
    </>}
  </div>;
}

function GitHubSetupGuide({ isAdmin }: { isAdmin: boolean }) {
  return <section aria-labelledby="github-setup-heading" className="rounded-xl border border-border bg-card p-5 sm:p-6">
    <h2 id="github-setup-heading" className="border-b border-border pb-4 text-lg font-semibold">How to connect repositories</h2>
    <ol className="mt-4 space-y-4 text-sm">
      <li className="flex gap-3"><span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted font-medium tabular-nums">1</span><div><h3 className="font-medium">Connect your account</h3><p className="mt-1 max-w-2xl leading-6 text-muted-foreground">Authorize Meldora on GitHub so it can check your personal repository access. Every person connects their own account.</p></div></li>
      <li className="flex gap-3"><span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted font-medium tabular-nums">2</span><div><h3 className="font-medium">Install the GitHub App</h3><p className="mt-1 max-w-2xl leading-6 text-muted-foreground">Install it on the account or organization that owns the repositories and choose which repositories it may access. An organization owner may need to approve this.</p><Link href="/dashboard/github/guide" className="mt-2 inline-block text-primary underline underline-offset-4">View the installation guide</Link></div></li>
      <li className="flex gap-3"><span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted font-medium tabular-nums">3</span><div><h3 className="font-medium">Add a repository to the workspace</h3><p className="mt-1 max-w-2xl leading-6 text-muted-foreground">{isAdmin ? "After connecting your account, choose Add repository to select an accessible repository." : "A workspace admin adds repositories. You can view connected repositories that your GitHub account can access."}</p></div></li>
    </ol>
  </section>;
}

function RepositoryLabel({ repo }: { repo: Repository }) {
  return <div className="flex min-w-0 items-start gap-3"><GitFork className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div className="min-w-0"><p className="break-all text-sm font-medium">{repo.name}</p><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{repo.private ? <><LockKeyhole className="size-3" /> Private</> : "Public"}</p></div></div>;
}

function EmptyDetails({ label }: { label: string }) {
  return <div className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">No {label} found for this repository.</div>;
}
