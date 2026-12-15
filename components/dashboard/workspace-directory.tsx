"use client";

import { announceContextChange } from "@/lib/context-change";

import { useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CreateWorkspaceDialog } from "@/components/dashboard/create-workspace-dialog";

type Workspace = { id: string; name: string; description: string | null; role: string };

export function WorkspaceDirectory({ workspaces }: { workspaces: Workspace[] }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function openWorkspace(workspaceId: string) {
    if (opening || !window.dispatchEvent(new Event("meldora:before-context-change", { cancelable: true }))) return;
    setOpening(workspaceId); setError("");
    try {
      const response = await fetch("/api/v1/workspace/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId }) });
      if (!response.ok) throw new Error("Could not open this workspace. Check your access and try again.");
      announceContextChange();
      window.location.assign("/dashboard/workspace");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not open the workspace."); setOpening(null); }
  }

  return <div className="mx-auto w-full max-w-4xl min-w-0 space-y-8">
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6"><div><h1 className="text-balance text-3xl font-semibold">Your workspaces</h1><p className="mt-2 text-pretty text-sm text-muted-foreground">Choose a workspace to continue, or create one for your team.</p></div><Button onClick={() => setCreateOpen(true)}><Plus className="size-4" /> Create workspace</Button></header>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {workspaces.length ? <ul className="divide-y rounded-lg border bg-card">{workspaces.map((workspace) => <li key={workspace.id}><button type="button" disabled={Boolean(opening)} onClick={() => void openWorkspace(workspace.id)} className="flex min-h-20 w-full items-center gap-4 px-5 py-4 text-left hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"><span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 font-semibold text-primary">{workspace.name.charAt(0).toUpperCase()}</span><span className="min-w-0 flex-1"><span className="block break-words font-medium">{workspace.name}</span><span className="mt-1 block text-sm text-muted-foreground">{opening === workspace.id ? "Opening workspace..." : workspace.description || workspace.role.toLowerCase()}</span></span><ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /></button></li>)}</ul> : <div className="rounded-lg border border-dashed p-6"><h2 className="font-medium">No workspaces yet</h2><p className="mt-2 text-sm text-muted-foreground">Create a workspace or accept an invitation from your team.</p></div>}
    <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
  </div>;
}
