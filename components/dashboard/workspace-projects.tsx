"use client";

import { announceContextChange } from "@/lib/context-change";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, FolderKanban } from "lucide-react";

const PREVIEW_LIMIT = 4;

type Project = { id: string; name: string; description: string | null; isDefault: boolean };

export function WorkspaceProjects({ projects, activeProjectId }: { projects: Project[]; activeProjectId?: string }) {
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
  return <section aria-labelledby="workspace-projects-heading" className="min-w-0 rounded-xl border border-border bg-card p-5 sm:p-6">
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4"><div><h2 id="workspace-projects-heading" className="text-lg font-semibold">Projects <span aria-hidden="true" className="ml-1 text-sm font-normal tabular-nums text-muted-foreground">{projects.length}</span></h2><p className="mt-1 text-sm text-muted-foreground">Choose where you want to work.</p></div><Link href="/dashboard/projects" className="inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">Manage projects</Link></div>
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    {projects.length ? <>
      <ul className="divide-y divide-border">{visible.map((project) => <li key={project.id}><button type="button" onClick={() => void open(project.id)} disabled={Boolean(opening)} className="group -mx-2 flex min-h-18 w-[calc(100%+1rem)] items-center gap-4 rounded-lg px-2 py-3.5 text-left transition-colors hover:bg-accent/60 focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground"><FolderKanban className="size-5" aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold">{project.name}</span><span className="mt-1 block break-words text-sm text-muted-foreground">{opening === project.id ? "Opening project..." : project.description || (project.isDefault ? "Default project" : "Project workspace")}</span></span><ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden="true" /></button></li>)}</ul>
      {hiddenCount > 0 && <div className="mt-4 border-t border-border pt-3"><Link href="/dashboard/projects" className="inline-flex min-h-9 items-center text-sm font-medium tabular-nums text-primary underline-offset-4 hover:underline">See {hiddenCount} more</Link></div>}
    </> : <div className="mt-4 flex items-start gap-3 rounded-lg border border-dashed border-border p-4"><FolderKanban className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" /><div><h3 className="text-sm font-medium">No projects available</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">Projects bring your team&apos;s work and conversations together. <Link href="/dashboard/projects" className="text-primary underline underline-offset-4">View projects</Link> or ask an admin for access.</p></div></div>}
  </section>;
}
