"use client";

import { announceContextChange } from "@/lib/context-change";

import { useState } from "react";
import Link from "next/link";
import { BookOpenCheck, FilePlus2, ListPlus, MessageSquare, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

type Project = { id: string; name: string; canCreateTask: boolean; canCreateDocument: boolean };
type Props = { projects: Project[]; activeProjectId?: string };

export default function QuickActions({ projects, activeProjectId }: Props) {
  const [projectId, setProjectId] = useState(projects.some((project) => project.id === activeProjectId) ? activeProjectId! : projects[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selected = projects.find((project) => project.id === projectId);

  async function openProjectAction(path: string, permission: "view_work" | "manage_tasks" | "manage_documents") {
    if (!selected || busy || !window.dispatchEvent(new Event("meldora:before-context-change", { cancelable: true }))) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/projects/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: selected.id, permission }) });
      if (!response.ok) throw new Error();
      announceContextChange();
      window.location.assign(path);
    } catch { setError("Could not open this project. Your access may have changed; refresh and try again."); setBusy(false); }
  }

  return <section aria-labelledby="quick-actions-heading" className="min-w-0 rounded-xl border border-border bg-card p-5 sm:p-6">
    <div><h2 id="quick-actions-heading" className="text-lg font-semibold">Quick actions</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">Start work in a project.</p></div>
    {projects.length ? <div className="mt-5 space-y-4">
      <div><label htmlFor="quick-action-project" className="text-sm font-medium">Project</label><select id="quick-action-project" value={projectId} disabled={busy} onChange={(event) => { setProjectId(event.target.value); setError(""); }} className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring">{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        {selected?.canCreateTask && <Button type="button" disabled={busy} className="min-h-11 justify-start" onClick={() => void openProjectAction("/dashboard/tasks?new=1", "manage_tasks")}><ListPlus className="size-4" /> New task</Button>}
        {selected?.canCreateDocument && <Button type="button" variant="outline" disabled={busy} className="min-h-11 justify-start" onClick={() => void openProjectAction("/dashboard/documents?new=1", "manage_documents")}><FilePlus2 className="size-4" /> New document</Button>}
        <Button type="button" variant="outline" disabled={busy || !selected} className="min-h-11 justify-start sm:col-span-2 xl:col-span-1 2xl:col-span-2" onClick={() => void openProjectAction("/dashboard/decisions", "view_work")}><BookOpenCheck className="size-4" /> Open decisions</Button>
      </div>
    </div> : <p className="mt-4 text-sm leading-6 text-muted-foreground">Choose an accessible project before creating work. <Link href="/dashboard/projects" className="text-primary underline underline-offset-4">View projects</Link></p>}
    {selected && !selected.canCreateTask && !selected.canCreateDocument && <p className="mt-3 text-sm text-muted-foreground">Your role can view this project but cannot create tasks or documents.</p>}
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-border pt-3"><Link href="/dashboard/chat" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><MessageSquare className="size-4" /> Workspace chat</Link><Link href="/dashboard/team" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><Users className="size-4" /> View team</Link></div>
  </section>;
}
