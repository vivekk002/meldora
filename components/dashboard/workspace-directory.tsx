"use client";

import { announceContextChange } from "@/lib/context-change";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Check, ChevronDown, ChevronRight, FolderKanban, Plus, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CreateWorkspaceDialog } from "@/components/dashboard/create-workspace-dialog";
import { cn } from "@/lib/utils";

type Workspace = {
  id: string;
  name: string;
  description: string | null;
  role: string;
  projectsCount: number;
  membersCount: number;
};

function isDemoWorkspace(name: string) {
  return /\(demo\)$/i.test(name.trim());
}

function cleanDisplayName(name: string) {
  return name.replace(/\s*\(demo\)$/i, "").trim();
}

export function WorkspaceDirectory({
  workspaces,
  activeWorkspaceId,
}: {
  workspaces: Workspace[];
  activeWorkspaceId?: string;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const teamWorkspaces = workspaces.filter((workspace) => !isDemoWorkspace(workspace.name));
  const demoWorkspaces = workspaces.filter((workspace) => isDemoWorkspace(workspace.name));
  const [demosExpanded, setDemosExpanded] = useState(teamWorkspaces.length <= 1);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredTeam = normalizedQuery
    ? teamWorkspaces.filter(
        (item) =>
          item.name.toLowerCase().includes(normalizedQuery) ||
          (item.description?.toLowerCase().includes(normalizedQuery) ?? false)
      )
    : teamWorkspaces;
  const filteredDemo = normalizedQuery
    ? demoWorkspaces.filter(
        (item) =>
          item.name.toLowerCase().includes(normalizedQuery) ||
          (item.description?.toLowerCase().includes(normalizedQuery) ?? false)
      )
    : demoWorkspaces;

  const showDemosList = normalizedQuery ? filteredDemo.length > 0 : demosExpanded;

  async function openWorkspace(workspaceId: string) {
    if (opening || !window.dispatchEvent(new Event("meldora:before-context-change", { cancelable: true }))) return;
    setOpening(workspaceId);
    setError("");
    try {
      const response = await fetch("/api/v1/workspace/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId }),
      });
      if (!response.ok) throw new Error("Could not open this workspace. Check your access and try again.");
      announceContextChange();
      window.location.assign("/dashboard/workspace");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the workspace.");
      setOpening(null);
    }
  }

  function renderWorkspaceCard(workspace: Workspace, demo = false) {
    const isActive = workspace.id === activeWorkspaceId;
    const isOpening = opening === workspace.id;
    const title = demo ? cleanDisplayName(workspace.name) : workspace.name;
    const roleLabel = workspace.role.charAt(0).toUpperCase() + workspace.role.slice(1).toLowerCase();

    return (
      <li key={workspace.id} className="min-w-0">
        <button
          type="button"
          disabled={Boolean(opening)}
          onClick={() => void openWorkspace(workspace.id)}
          className={cn(
            "group flex h-full w-full flex-col justify-between gap-4 rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60",
            isActive
              ? "border-primary/40 bg-card ring-1 ring-primary/20 hover:border-primary/60"
              : demo
                ? "border-border/70 bg-card/60 hover:border-border hover:bg-card"
                : "border-border bg-card hover:border-primary/35 hover:bg-accent/30"
          )}
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : demo
                        ? "bg-muted text-muted-foreground"
                        : "bg-primary/10 text-primary"
                  )}
                >
                  {title.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-foreground">
                    {title}
                  </span>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {isActive && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-medium text-accent-foreground">
                        <Check className="size-3" aria-hidden="true" />
                        Active
                      </span>
                    )}
                    {demo ? (
                      <span className="inline-flex items-center rounded-md border border-border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        Sample
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {roleLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <ArrowUpRight
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
              />
            </div>

            {isOpening ? (
              <p className="text-xs leading-5 text-primary">Opening workspace...</p>
            ) : workspace.description ? (
              <p className="line-clamp-2 text-pretty text-xs leading-5 text-muted-foreground">
                {workspace.description}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-4 border-t border-border/60 pt-3 text-xs tabular-nums text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <FolderKanban className="size-3.5" aria-hidden="true" />
              {workspace.projectsCount} {workspace.projectsCount === 1 ? "project" : "projects"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3.5" aria-hidden="true" />
              {workspace.membersCount} {workspace.membersCount === 1 ? "member" : "members"}
            </span>
          </div>
        </button>
      </li>
    );
  }

  return (
    <div className="w-full max-w-7xl min-w-0 space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground">
            Your workspaces
          </h1>
          <p className="mt-1 text-pretty text-sm text-muted-foreground">
            Select a workspace to open its projects, decisions, and team conversations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
          {workspaces.length >= 4 && (
            <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-initial">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Filter workspaces..."
                aria-label="Filter workspaces"
                className="h-9 pl-9 text-sm"
              />
            </div>
          )}
          <Button size="sm" className="h-9" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" /> Create workspace
          </Button>
        </div>
      </header>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          {error}
        </p>
      )}

      {workspaces.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8">
          <h2 className="font-medium text-foreground">No workspaces yet</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            Create a workspace for your team or check your invitations to join an existing one.
          </p>
          <Button asChild variant="outline" size="sm" className="mr-2 mt-4"><Link href="/dashboard/invitations">Your invitations</Link></Button>
          <Button size="sm" className="mt-4" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" /> Create workspace
          </Button>
        </div>
      ) : filteredTeam.length === 0 && filteredDemo.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
          No workspaces match &ldquo;{query.trim()}&rdquo;.{" "}
          <button
            type="button"
            onClick={() => setQuery("")}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Clear filter
          </button>
        </div>
      ) : (
        <div className="space-y-7">
          {filteredTeam.length > 0 && (
            <section aria-labelledby="team-workspaces-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 id="team-workspaces-heading" className="text-sm font-medium text-muted-foreground">
                  Team workspaces{" "}
                  <span className="ml-1 tabular-nums text-foreground/70">{filteredTeam.length}</span>
                </h2>
              </div>
              <ul className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                {filteredTeam.map((workspace) => renderWorkspaceCard(workspace, false))}
              </ul>
            </section>
          )}

          {demoWorkspaces.length > 0 && (filteredDemo.length > 0 || !normalizedQuery) && (
            <section aria-labelledby="demo-workspaces-heading" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/50 px-4 py-3">
                <div className="min-w-0">
                  <h2 id="demo-workspaces-heading" className="text-sm font-medium text-foreground">
                    Sample workspaces{" "}
                    <span className="ml-1 tabular-nums text-muted-foreground">{demoWorkspaces.length}</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Explore pre-populated product, engineering, and design setups.
                  </p>
                </div>
                {!normalizedQuery && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-expanded={demosExpanded}
                    onClick={() => setDemosExpanded((open) => !open)}
                    className="h-8 gap-1.5 text-xs"
                  >
                    {demosExpanded ? (
                      <>
                        <ChevronDown className="size-3.5" aria-hidden="true" />
                        Hide samples
                      </>
                    ) : (
                      <>
                        <ChevronRight className="size-3.5" aria-hidden="true" />
                        Show samples
                      </>
                    )}
                  </Button>
                )}
              </div>

              {showDemosList && (
                <ul className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredDemo.map((workspace) => renderWorkspaceCard(workspace, true))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}

      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
