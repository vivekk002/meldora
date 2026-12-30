"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, GitPullRequest, Plus, Rocket, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type PullOption = {
  id: string;
  repositoryName: string;
  number: number;
  title: string;
  state: string;
  htmlUrl: string;
  linked: boolean;
};

type DeploymentOption = {
  id: string;
  linkId?: string;
  repositoryName: string;
  environment: string | null;
  state: string | null;
  ref: string | null;
  sha: string | null;
  environmentUrl: string | null;
  updatedAt: string | null;
  linked?: boolean;
};

function depVariant(state: string | null): "success" | "warning" | "destructive" | "outline" {
  const s = (state ?? "").toLowerCase();
  if (s === "success") return "success";
  if (s === "failure" || s === "error") return "destructive";
  if (s === "in_progress" || s === "pending" || s === "queued") return "warning";
  return "outline";
}

export function TaskGitHubLinks({
  taskId,
  canWrite,
  suggest,
  onCountsChange,
}: {
  taskId: string;
  canWrite: boolean;
  suggest?: () => void;
  onCountsChange?: (counts: { pulls: number; deployments: number }) => void;
}) {
  const [repositories, setRepositories] = useState<{ id: string; fullName: string }[]>([]);
  const [linkedPulls, setLinkedPulls] = useState<PullOption[]>([]);
  const [pullOptions, setPullOptions] = useState<PullOption[]>([]);
  const [deploymentOptions, setDeploymentOptions] = useState<DeploymentOption[]>([]);
  const [linkedDeployments, setLinkedDeployments] = useState<DeploymentOption[]>([]);
  const [pickerMode, setPickerMode] = useState<"none" | "pullRequest" | "deployment">("none");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (search = "") => {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/v1/tasks/${encodeURIComponent(taskId)}/github?${params}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setRepositories(data.repositories ?? []);
      setLinkedPulls(data.linkedPulls ?? []);
      setPullOptions(data.pullRequests ?? []);
      setDeploymentOptions(data.deployments ?? []);
      setLinkedDeployments(data.linkedDeployments ?? []);
      onCountsChange?.({
        pulls: (data.linkedPulls ?? []).length,
        deployments: (data.linkedDeployments ?? []).length,
      });
      setError("");
    } catch {
      setError("Could not load project GitHub items.");
    } finally {
      setLoading(false);
    }
  }, [taskId, onCountsChange]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load(query);
    }, query ? 200 : 0);
    return () => clearTimeout(timer);
  }, [load, query]);

  async function mutate(kind: "pullRequest" | "deployment", referenceId: string, method: "POST" | "DELETE") {
    if (busyId) return;
    setBusyId(referenceId);
    setError("");
    try {
      const res = await fetch(`/api/v1/tasks/${encodeURIComponent(taskId)}/github`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, referenceId }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not update link.");
      await load(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update link.");
    } finally {
      setBusyId(null);
    }
  }

  const unlinkedPulls = pullOptions.filter((pr) => !pr.linked);
  const unlinkedDeps = deploymentOptions.filter((dep) => !dep.linked);
  const totalCount = linkedPulls.length + linkedDeployments.length;

  return (
    <section className="space-y-2.5" aria-label="Pull requests and deployments">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <GitPullRequest className="size-3.5" aria-hidden="true" />
          <span>PRs &amp; deployments</span>
          {totalCount > 0 && (
            <span className="rounded-full bg-muted px-1.5 py-0 text-[11px] font-medium tabular-nums text-foreground">
              {totalCount}
            </span>
          )}
        </h3>

        {canWrite && repositories.length > 0 && (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setPickerMode((current) => (current === "pullRequest" ? "none" : "pullRequest"))}
            >
              {pickerMode === "pullRequest" ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
              Link PR
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-7 gap-1 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setPickerMode((current) => (current === "deployment" ? "none" : "deployment"))}
            >
              {pickerMode === "deployment" ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
              Link deploy
            </Button>
          </div>
        )}
      </div>

      {loading ? (
        <p role="status" className="text-xs text-muted-foreground">Checking repository links…</p>
      ) : (
        <>
          {totalCount > 0 ? (
            <div className="space-y-1.5">
              {linkedPulls.map((pr) => (
                <div
                  key={pr.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background/80 px-3 py-2 transition-colors hover:border-primary/35 hover:bg-muted/40"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground" aria-hidden="true">
                      <GitPullRequest className="size-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {pr.repositoryName} #{pr.number}
                        </span>
                        <Badge
                          variant={pr.state === "merged" ? "success" : pr.state === "open" ? "secondary" : "outline"}
                          className="px-1.5 py-0 text-[11px] capitalize"
                        >
                          {pr.state}
                        </Badge>
                      </div>
                      <a
                        href={pr.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 inline-flex max-w-full items-center gap-1 break-words text-sm font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                      >
                        <span>{pr.title}</span>
                        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                  {canWrite && (
                    <Button
                      variant="ghost"
                      size="xs"
                      disabled={busyId === pr.id}
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => void mutate("pullRequest", pr.id, "DELETE")}
                    >
                      Unlink
                    </Button>
                  )}
                </div>
              ))}

              {linkedDeployments.map((dep) => (
                <div
                  key={dep.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background/80 px-3 py-2 transition-colors hover:border-primary/35 hover:bg-muted/40"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground" aria-hidden="true">
                      <Rocket className="size-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-foreground">
                          {dep.environment || "Deployment"}
                        </span>
                        <Badge variant={depVariant(dep.state)} className="px-1.5 py-0 text-[11px] capitalize">
                          {(dep.state || "unknown").replaceAll("_", " ")}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground">{dep.repositoryName}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {dep.ref ? `${dep.ref}` : ""}
                        {dep.ref && dep.sha ? " · " : ""}
                        {dep.sha ? <span className="font-mono">{dep.sha.slice(0, 7)}</span> : ""}
                        {dep.environmentUrl && (
                          <>
                            {(dep.ref || dep.sha) ? " · " : ""}
                            <a
                              href={dep.environmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary underline underline-offset-2"
                            >
                              Open environment
                            </a>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  {canWrite && (
                    <Button
                      variant="ghost"
                      size="xs"
                      disabled={busyId === dep.id}
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => void mutate("deployment", dep.id, "DELETE")}
                    >
                      Unlink
                    </Button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            pickerMode === "none" && (
              <p className="rounded-lg border border-dashed border-border/80 px-3 py-2.5 text-xs text-muted-foreground">
                {repositories.length > 0 ? (
                  "No PRs or deployments linked to this task."
                ) : (
                  <>
                    No GitHub repository connected to this project yet.{" "}
                    <Link href="/dashboard/project/github" className="text-primary underline underline-offset-2">
                      Connect one
                    </Link>
                  </>
                )}
              </p>
            )
          )}

          {suggest && linkedPulls.some((pr) => pr.state === "merged") && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-accent/55 px-3 py-2 text-xs">
              <p className="text-foreground">A linked pull request was merged. Mark this task complete?</p>
              <Button variant="outline" size="xs" className="bg-background" onClick={suggest}>
                Mark complete
              </Button>
            </div>
          )}

          {canWrite && pickerMode !== "none" && (
            <div className="space-y-2 rounded-lg border border-border bg-muted/25 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={
                    pickerMode === "pullRequest"
                      ? "Search PR title or #number…"
                      : "Search environment, ref, or commit SHA…"
                  }
                  aria-label={pickerMode === "pullRequest" ? "Search pull requests" : "Search deployments"}
                  className="h-8 bg-background pl-8 text-xs"
                />
              </div>

              {pickerMode === "pullRequest" ? (
                unlinkedPulls.length > 0 ? (
                  <ul className="max-h-48 space-y-1 overflow-y-auto">
                    {unlinkedPulls.map((pr) => (
                      <li key={pr.id} className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-background px-2.5 py-1.5 text-xs">
                        <div className="min-w-0 flex-1">
                          <span className="font-medium text-muted-foreground">#{pr.number}</span>{" "}
                          <span className="truncate font-medium text-foreground">{pr.title}</span>
                          <span className="ml-1.5 text-[11px] capitalize text-muted-foreground">({pr.state})</span>
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={busyId === pr.id}
                          onClick={() => void mutate("pullRequest", pr.id, "POST")}
                        >
                          Link
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">No matching unlinked pull requests in this project&apos;s repositories.</p>
                )
              ) : unlinkedDeps.length > 0 ? (
                <ul className="max-h-48 space-y-1 overflow-y-auto">
                  {unlinkedDeps.map((dep) => (
                    <li key={dep.id} className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-background px-2.5 py-1.5 text-xs">
                      <div className="min-w-0 flex-1 truncate">
                        <span className="font-medium text-foreground">{dep.environment || "Deployment"}</span>
                        {dep.ref && <span className="ml-1.5 text-muted-foreground">{dep.ref}</span>}
                        {dep.sha && <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">{dep.sha.slice(0, 7)}</span>}
                      </div>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={busyId === dep.id}
                        onClick={() => void mutate("deployment", dep.id, "POST")}
                      >
                        Link
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">No matching unlinked deployments in this project&apos;s repositories.</p>
              )}
            </div>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}{" "}
          <button type="button" className="underline" onClick={() => void load(query)}>
            Retry
          </button>
        </p>
      )}
    </section>
  );
}
