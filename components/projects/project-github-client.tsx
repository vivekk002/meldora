"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BookOpenCheck,
  CheckSquare,
  CircleDot,
  GitBranch,
  GitPullRequest,
  Github,
  Plus,
  Rocket,
  Settings2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/native-select";
import { WorkPage, WorkPageHeader } from "@/components/dashboard/work-page";

export type ProjectRepoItem = {
  id: string;
  fullName: string;
  htmlUrl: string;
  isPrivate: boolean;
  defaultBranch: string | null;
};

export type ProjectPullItem = {
  id: string;
  repositoryMappingId: string;
  repositoryName: string;
  number: number;
  title: string;
  state: string;
  isDraft: boolean;
  htmlUrl: string;
  authorLogin: string | null;
  headBranch: string | null;
  baseBranch: string | null;
  updatedAt: string | null;
  linkedTasks: { id: string; title: string }[];
  linkedDecisions: { id: string; title: string }[];
};

export type ProjectIssueItem = {
  id: string;
  repositoryMappingId: string;
  repositoryName: string;
  number: number;
  title: string;
  state: string;
  htmlUrl: string;
  authorLogin: string | null;
  updatedAt: string | null;
};

export type ProjectDeploymentItem = {
  id: string;
  repositoryMappingId: string;
  repositoryName: string;
  environment: string | null;
  state: string | null;
  ref: string | null;
  sha: string | null;
  environmentUrl: string | null;
  updatedAt: string | null;
};

type Tab = "pull-requests" | "issues" | "deployments";

function deploymentBadgeVariant(state: string | null): "success" | "warning" | "destructive" | "secondary" | "outline" {
  const s = (state ?? "").toLowerCase();
  if (s === "success") return "success";
  if (s === "failure" || s === "error") return "destructive";
  if (s === "in_progress" || s === "pending" || s === "queued") return "warning";
  return "outline";
}

function formatShortDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function ProjectGitHubClient({
  context,
  projectId,
  isAdmin,
  repositories,
  availableRepositories,
  pullRequests,
  issues,
  deployments,
}: {
  context: string;
  projectId: string;
  isAdmin: boolean;
  repositories: ProjectRepoItem[];
  availableRepositories: ProjectRepoItem[];
  pullRequests: ProjectPullItem[];
  issues: ProjectIssueItem[];
  deployments: ProjectDeploymentItem[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("pull-requests");
  const [selectedRepoId, setSelectedRepoId] = useState<string>("all");
  const [addingRepoId, setAddingRepoId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const unlinkedAvailable = availableRepositories.filter(
    (repo) => !repositories.some((linked) => linked.id === repo.id),
  );

  const visiblePulls =
    selectedRepoId === "all"
      ? pullRequests
      : pullRequests.filter((item) => item.repositoryMappingId === selectedRepoId);
  const visibleIssues =
    selectedRepoId === "all"
      ? issues
      : issues.filter((item) => item.repositoryMappingId === selectedRepoId);
  const visibleDeployments =
    selectedRepoId === "all"
      ? deployments
      : deployments.filter((item) => item.repositoryMappingId === selectedRepoId);

  // Latest deployment per repo + environment for a quick status strip.
  const latestByEnv = new Map<string, ProjectDeploymentItem>();
  for (const dep of visibleDeployments) {
    const key = `${dep.repositoryMappingId}:${(dep.environment || "default").toLowerCase()}`;
    if (!latestByEnv.has(key)) latestByEnv.set(key, dep);
  }
  const envSnapshots = [...latestByEnv.values()];

  async function linkRepository(repositoryMappingId: string) {
    if (!repositoryMappingId || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/projects/${encodeURIComponent(projectId)}/repositories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryMappingId }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Could not connect repository.");
      setAddingRepoId("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect repository.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <WorkPage className="gap-4">
      <WorkPageHeader
        context={context}
        title="GitHub"
        description={
          repositories.length
            ? "Pull requests, issues, and deployments synced from repositories connected to this project."
            : "Connect a GitHub repository to see its pull requests, issues, and deployments inside this project."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <Button asChild size="sm" variant="outline" className="h-9 gap-1.5">
                <Link href={`/dashboard/projects?project=${encodeURIComponent(projectId)}`}>
                  <Settings2 className="size-4" />
                  Manage repos
                </Link>
              </Button>
            )}
            <Button asChild size="sm" variant="ghost" className="h-9 gap-1.5 text-muted-foreground hover:text-foreground">
              <Link href="/dashboard/github">
                <Github className="size-4" />
                Workspace GitHub
              </Link>
            </Button>
          </div>
        }
      />

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {repositories.length === 0 ? (
        <section className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
          <div className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-accent text-primary">
            <Github className="size-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-foreground">No repository connected to this project</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            {isAdmin
              ? unlinkedAvailable.length > 0
                ? "Select a workspace GitHub repository below to track its pull requests, issues, and deployments here."
                : "Connect a repository in Workspace GitHub first, then attach it to this project."
              : "Ask a workspace admin to connect a GitHub repository to this project."}
          </p>

          {isAdmin && (
            <div className="mx-auto mt-5 flex max-w-md flex-wrap items-center justify-center gap-2">
              {unlinkedAvailable.length > 0 ? (
                <>
                  <NativeSelect
                    aria-label="Choose repository to connect"
                    value={addingRepoId}
                    onChange={(event) => setAddingRepoId(event.target.value)}
                    wrapperClassName="min-w-52 flex-1"
                    className="h-9 text-sm"
                  >
                    <option value="">Select a repository…</option>
                    {unlinkedAvailable.map((repo) => (
                      <option key={repo.id} value={repo.id}>
                        {repo.fullName}
                      </option>
                    ))}
                  </NativeSelect>
                  <Button
                    type="button"
                    size="sm"
                    className="h-9 gap-1.5"
                    disabled={!addingRepoId || busy}
                    onClick={() => void linkRepository(addingRepoId)}
                  >
                    <Plus className="size-4" />
                    {busy ? "Connecting…" : "Connect repo"}
                  </Button>
                </>
              ) : (
                <Button asChild size="sm" className="h-9 gap-1.5">
                  <Link href="/dashboard/github">
                    <Github className="size-4" />
                    Open Workspace GitHub
                  </Link>
                </Button>
              )}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Connected repository chips (filter when 2+ repos connected) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Connected repositories">
              {repositories.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSelectedRepoId("all")}
                  className={`inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                    selectedRepoId === "all"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  }`}
                >
                  All repos ({repositories.length})
                </button>
              )}
              {repositories.map((repo) => {
                const active = repositories.length === 1 || selectedRepoId === repo.id;
                return (
                  <div
                    key={repo.id}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                      active && repositories.length > 1
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground"
                    }`}
                  >
                    <Github className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
                    {repositories.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => setSelectedRepoId(repo.id)}
                        className="truncate hover:underline"
                      >
                        {repo.fullName}
                      </button>
                    ) : (
                      <span className="truncate">{repo.fullName}</span>
                    )}
                    {repo.defaultBranch && (
                      <span className={`hidden items-center gap-0.5 text-[11px] sm:inline-flex ${active && repositories.length > 1 ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                        <GitBranch className="size-3" aria-hidden="true" />
                        {repo.defaultBranch}
                      </span>
                    )}
                    <a
                      href={repo.htmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${repo.fullName} on GitHub`}
                      className={`ml-0.5 rounded hover:opacity-80 ${active && repositories.length > 1 ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                );
              })}
            </div>

            {isAdmin && unlinkedAvailable.length > 0 && (
              <div className="flex items-center gap-2">
                <NativeSelect
                  aria-label="Connect another repository"
                  value={addingRepoId}
                  onChange={(event) => setAddingRepoId(event.target.value)}
                  className="h-8 text-xs"
                >
                  <option value="">+ Connect repo…</option>
                  {unlinkedAvailable.map((repo) => (
                    <option key={repo.id} value={repo.id}>
                      {repo.fullName}
                    </option>
                  ))}
                </NativeSelect>
                {addingRepoId && (
                  <Button size="sm" className="h-8 text-xs" disabled={busy} onClick={() => void linkRepository(addingRepoId)}>
                    Add
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Tabs */}
          <div role="tablist" aria-label="Repository activity" className="flex items-center gap-1.5 overflow-x-auto border-b border-border pb-2.5">
            {([
              { id: "pull-requests", label: "Pull requests", count: visiblePulls.length, icon: GitPullRequest },
              { id: "issues", label: "Issues", count: visibleIssues.length, icon: CircleDot },
              { id: "deployments", label: "Deployments", count: visibleDeployments.length, icon: Rocket },
            ] as const).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  }`}
                >
                  <item.icon className="size-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                  <span className={`tabular-nums ${active ? "text-primary-foreground/80" : "text-muted-foreground/80"}`}>
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Pull Requests */}
          {tab === "pull-requests" && (
            visiblePulls.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
                No synced pull requests yet for the connected {repositories.length === 1 ? "repository" : "repositories"}.
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                <ul className="divide-y divide-border/80">
                  {visiblePulls.map((pr) => (
                    <li key={pr.id} className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-muted/35 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-medium text-muted-foreground">
                            {pr.repositoryName} #{pr.number}
                          </span>
                          <Badge
                            variant={pr.state === "merged" ? "success" : pr.isDraft ? "outline" : pr.state === "open" ? "secondary" : "outline"}
                            className="px-1.5 py-0 text-[11px] capitalize"
                          >
                            {pr.isDraft && pr.state === "open" ? "Draft" : pr.state}
                          </Badge>
                          {pr.updatedAt && (
                            <span className="text-[11px] tabular-nums text-muted-foreground">
                              {formatShortDate(pr.updatedAt)}
                            </span>
                          )}
                        </div>

                        <a
                          href={pr.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1 break-words text-sm font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                        >
                          <span>{pr.title}</span>
                          <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                        </a>

                        {(pr.headBranch || pr.baseBranch || pr.authorLogin) && (
                          <p className="text-xs text-muted-foreground">
                            {pr.authorLogin ? `${pr.authorLogin}` : ""}
                            {pr.authorLogin && (pr.headBranch || pr.baseBranch) ? " · " : ""}
                            {pr.headBranch && pr.baseBranch ? `${pr.headBranch} → ${pr.baseBranch}` : pr.headBranch || pr.baseBranch || ""}
                          </p>
                        )}

                        {(pr.linkedTasks.length > 0 || pr.linkedDecisions.length > 0) && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {pr.linkedTasks.map((task) => (
                              <Link
                                key={task.id}
                                href={`/dashboard/tasks?task=${encodeURIComponent(task.id)}`}
                                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground hover:border-primary/40 hover:text-primary"
                              >
                                <CheckSquare className="size-3 text-primary" aria-hidden="true" />
                                <span className="max-w-48 truncate">{task.title}</span>
                              </Link>
                            ))}
                            {pr.linkedDecisions.map((decision) => (
                              <Link
                                key={decision.id}
                                href={`/dashboard/decisions?decision=${encodeURIComponent(decision.id)}`}
                                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground hover:border-primary/40 hover:text-primary"
                              >
                                <BookOpenCheck className="size-3 text-copper" aria-hidden="true" />
                                <span className="max-w-48 truncate">{decision.title || "Untitled decision"}</span>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )
          )}

          {/* Issues */}
          {tab === "issues" && (
            visibleIssues.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
                No synced issues yet for the connected {repositories.length === 1 ? "repository" : "repositories"}.
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                <ul className="divide-y divide-border/80">
                  {visibleIssues.map((issue) => (
                    <li key={issue.id} className="px-4 py-3 transition-colors hover:bg-muted/35">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-muted-foreground">
                          {issue.repositoryName} #{issue.number}
                        </span>
                        <Badge variant={issue.state === "closed" ? "success" : "secondary"} className="px-1.5 py-0 text-[11px] capitalize">
                          {issue.state}
                        </Badge>
                        {issue.updatedAt && (
                          <span className="text-[11px] tabular-nums text-muted-foreground">
                            {formatShortDate(issue.updatedAt)}
                          </span>
                        )}
                      </div>
                      <a
                        href={issue.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex max-w-full items-center gap-1 break-words text-sm font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                      >
                        <span>{issue.title}</span>
                        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      </a>
                      {issue.authorLogin && (
                        <p className="mt-0.5 text-xs text-muted-foreground">Opened by {issue.authorLogin}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )
          )}

          {/* Deployments */}
          {tab === "deployments" && (
            visibleDeployments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
                No deployments synced yet for the connected {repositories.length === 1 ? "repository" : "repositories"}.
              </p>
            ) : (
              <div className="space-y-4">
                {envSnapshots.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {envSnapshots.map((dep) => (
                      <div key={`env-${dep.id}`} className="rounded-xl border border-border bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {dep.environment || "Environment"}
                          </span>
                          <Badge variant={deploymentBadgeVariant(dep.state)} className="capitalize">
                            {(dep.state || "unknown").replaceAll("_", " ")}
                          </Badge>
                        </div>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {dep.repositoryName}
                          {dep.ref ? ` · ${dep.ref}` : ""}
                          {dep.sha ? ` · ${dep.sha.slice(0, 7)}` : ""}
                        </p>
                        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span className="tabular-nums">{formatShortDate(dep.updatedAt)}</span>
                          {dep.environmentUrl && (
                            <a
                              href={dep.environmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 font-medium text-primary underline-offset-4 hover:underline"
                            >
                              Visit
                              <ArrowUpRight className="size-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                  <ul className="divide-y divide-border/80">
                    {visibleDeployments.map((dep) => (
                      <li key={dep.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/35">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-foreground">{dep.environment || "Deployment"}</span>
                            <Badge variant={deploymentBadgeVariant(dep.state)} className="px-1.5 py-0 text-[11px] capitalize">
                              {(dep.state || "unknown").replaceAll("_", " ")}
                            </Badge>
                            <span className="text-xs text-muted-foreground">{dep.repositoryName}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {dep.ref ? `ref: ${dep.ref}` : ""}
                            {dep.ref && dep.sha ? " · " : ""}
                            {dep.sha ? <span className="font-mono">{dep.sha.slice(0, 7)}</span> : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                          <span className="tabular-nums">{formatShortDate(dep.updatedAt)}</span>
                          {dep.environmentUrl && (
                            <a
                              href={dep.environmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 font-medium text-primary underline-offset-4 hover:underline"
                            >
                              Open
                              <ArrowUpRight className="size-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )
          )}
        </>
      )}
    </WorkPage>
  );
}
