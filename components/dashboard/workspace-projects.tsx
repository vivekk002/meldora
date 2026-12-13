"use client";

import { announceContextChange } from "@/lib/context-change";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, FolderKanban } from "lucide-react";

type Project = { id: string; name: string; description: string | null; isDefault: boolean };

export function WorkspaceProjects({ projects, activeProjectId }: { projects: Project[]; activeProjectId?: string }) {
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState("");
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
  return <section aria-labelledby="workspace-projects-heading" className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="workspace-projects-heading" className="text-lg font-semibold">Projects <span aria-hidden="true" className="ml-1 text-sm font-normal text-muted-foreground">{projects.length}</span></h2><p className="mt-1 text-sm text-muted-foreground">Choose where you want to work.</p></div><Link href="/dashboard/projects" className="inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">Manage projects</Link></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {projects.length ? <ul className="overflow-hidden rounded-xl border border-border bg-card">{projects.map((project) => <li key={project.id} className="border-b border-border last:border-b-0"><button type="button" onClick={() => void open(project.id)} disabled={Boolean(opening)} className="group flex min-h-20 w-full items-center gap-4 px-4 py-4 text-left hover:bg-accent/60 focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60 sm:px-5"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground"><FolderKanban className="size-5" aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold">{project.name}</span><span className="mt-1 block break-words text-sm text-muted-foreground">{opening === project.id ? "Opening project..." : project.description || (project.isDefault ? "Default project" : "Project workspace")}</span></span><ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" /></button></li>)}</ul> : <div className="rounded-xl border border-dashed border-border p-6"><h3 className="text-sm font-medium">No projects available</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">Projects bring your team&apos;s work and conversations together. <Link href="/dashboard/projects" className="text-primary underline underline-offset-4">View projects</Link> or ask an admin for access.</p></div>}
  </section>;
}
