"use client";

import { announceContextChange } from "@/lib/context-change";

import { useState } from "react";
import Link from "./intent-link";
import { ArrowUpRight, FolderKanban } from "lucide-react";

const PREVIEW_LIMIT = 4;

type Project = { id: string; name: string; description: string | null; isDefault: boolean };

export function WorkspaceProjects({ projects, activeProjectId, isAdmin }: { projects: Project[]; activeProjectId?: string; isAdmin?: boolean }) {
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState("");
  const visible = projects.slice(0, PREVIEW_LIMIT);
  const hiddenCount = Math.max(0, projects.length - PREVIEW_LIMIT);
  async function open(projectId: string) {
    if (opening || !window.dispatchEvent(new Event("meldora:before-context-change", { cancelable: true }))) return;
    setOpening(projectId); setError("");
    try {
      if (projectId !== activeProjectId) {
        const response = await fetch("/api/v1/projects/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId }) });
        if (!response.ok) throw new Error("Could not open the project. Check your access and try again.");
      }
      announceContextChange();
      window.location.assign("/dashboard/project");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not open the project."); setOpening(null); }
  }
  return <section aria-labelledby="workspace-projects-heading" className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5">
      <div>
        <h2 id="workspace-projects-heading" className="text-base font-semibold">Projects <span aria-hidden="true" className="ml-1 text-xs font-normal tabular-nums text-muted-foreground">{projects.length}</span></h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Choose where you want to work.</p>
      </div>
      <div className="flex items-center gap-3">
        {isAdmin && projects.length <= 2 && <Link href="/dashboard/projects" className="inline-flex min-h-9 items-center text-xs font-medium text-muted-foreground hover:text-foreground">New project</Link>}
        <Link href="/dashboard/projects" className="inline-flex min-h-9 items-center text-xs font-medium text-primary underline-offset-4 hover:underline">Manage projects</Link>
      </div>
    </div>
    {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
    {projects.length ? <>
      <ul className="grid gap-3 sm:grid-cols-2">
        {visible.map((project) => {
          const isActive = project.id === activeProjectId;
          return (
            <li key={project.id} className="min-w-0">
              <button
                type="button"
                onClick={() => void open(project.id)}
                disabled={Boolean(opening)}
                className={`group flex h-full w-full items-start gap-3 rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60 ${isActive ? "border-primary/40 bg-accent/25 hover:border-primary/60" : "border-border bg-background/40 hover:border-primary/30 hover:bg-accent/35"}`}
              >
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg border ${isActive ? "border-primary/20 bg-primary/10 text-primary" : "border-border bg-muted/60 text-muted-foreground"}`}>
                  <FolderKanban className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">{project.name}</span>
                    {project.isDefault && <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">Default</span>}
                  </span>
                  {opening === project.id ? (
                    <span className="mt-1 block text-xs leading-5 text-primary">Opening project...</span>
                  ) : project.description ? (
                    <span className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{project.description}</span>
                  ) : null}
                </span>
                <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      {hiddenCount > 0 && <div className="mt-3.5 border-t border-border/70 pt-3"><Link href="/dashboard/projects" className="inline-flex min-h-8 items-center text-xs font-medium tabular-nums text-primary underline-offset-4 hover:underline">See {hiddenCount} more</Link></div>}
    </> : <div className="flex items-start gap-3 rounded-lg border border-dashed border-border p-4"><FolderKanban className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" /><div><h3 className="text-sm font-medium">No projects available</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">Projects bring your team&apos;s work and conversations together. <Link href="/dashboard/projects" className="text-primary underline underline-offset-4">View projects</Link> or ask an admin for access.</p></div></div>}
  </section>;
}
