"use client";

import { announceContextChange } from "@/lib/context-change";

import { useState } from "react";
import Link from "./intent-link";
import { BookOpenCheck, FilePlus2, ListPlus, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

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

  return <section aria-labelledby="quick-actions-heading" className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
    <div className="border-b border-border pb-3"><h2 id="quick-actions-heading" className="text-base font-semibold">Quick actions</h2><p className="mt-0.5 text-xs text-muted-foreground">Start work in a project.</p></div>
    {projects.length ? <div className="mt-3.5 space-y-3">
      <div><label htmlFor="quick-action-project" className="text-xs font-medium text-muted-foreground">Project</label><NativeSelect id="quick-action-project" value={projectId} disabled={busy} onChange={(event) => { setProjectId(event.target.value); setError(""); }} wrapperClassName="mt-1.5" className="h-9">{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</NativeSelect></div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {selected?.canCreateTask && <Button type="button" size="sm" disabled={busy} className={`h-9 justify-start ${selected?.canCreateDocument ? "sm:col-span-2" : ""}`} onClick={() => void openProjectAction("/dashboard/tasks?new=1", "manage_tasks")}><ListPlus className="size-4" /> New task</Button>}
        {selected?.canCreateDocument && <Button type="button" size="sm" variant="outline" disabled={busy} className="h-9 justify-start" onClick={() => void openProjectAction("/dashboard/documents?new=1", "manage_documents")}><FilePlus2 className="size-4" /> New document</Button>}
        <Button type="button" size="sm" variant="outline" disabled={busy || !selected} className={`h-9 justify-start ${selected && Boolean(selected.canCreateTask) !== Boolean(selected.canCreateDocument) ? "sm:col-span-2" : !selected?.canCreateTask && !selected?.canCreateDocument ? "sm:col-span-2" : ""}`} onClick={() => void openProjectAction("/dashboard/decisions", "view_work")}><BookOpenCheck className="size-4" /> Open decisions</Button>
      </div>
    </div> : <p className="mt-3.5 rounded-lg border border-dashed border-border p-3.5 text-xs leading-5 text-muted-foreground">Choose an accessible project before creating work. <Link href="/dashboard/projects" className="text-primary underline underline-offset-4">View projects</Link></p>}
    {selected && !selected.canCreateTask && !selected.canCreateDocument && <p className="mt-3 text-xs text-muted-foreground">Your role can view this project but cannot create tasks or documents.</p>}
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1 border-t border-border/70 pt-3"><Link href="/dashboard/chat" className="inline-flex min-h-8 items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><MessageSquare className="size-3.5" /> Workspace chat</Link></div>
  </section>;
}
