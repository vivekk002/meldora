"use client";

import { templatePath } from "@/lib/decision-template";
import { announceContextChange } from "@/lib/context-change";
import { trackFunnelEvent } from "@/lib/analytics";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CreateWorkspaceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  function changeOpen(next: boolean) {
    if (loading) return;
    if (!next) { setName(""); setError(""); }
    onOpenChange(next);
  }
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || loading) return;
    if (!window.dispatchEvent(new Event("meldora:before-context-change", { cancelable: true }))) return;
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/v1/workspace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: name.trim() }) });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setError(body?.error || "Could not create the workspace. Please try again.");
        setLoading(false);
        return;
      }
      trackFunnelEvent("workspace_created");
      announceContextChange();
      window.location.assign(window.location.pathname === "/dashboard/decisions" && new URLSearchParams(window.location.search).get("template") === "decision" ? templatePath : "/dashboard/workspace");
    } catch {
      setError("Could not create the workspace. Check your connection and try again.");
      setLoading(false);
    }
  }
  return <Dialog open={open} onOpenChange={changeOpen}>
    <DialogContent>
      <DialogHeader><DialogTitle>Create workspace</DialogTitle><DialogDescription>Start a separate workspace for your team. You can invite people after creating it.</DialogDescription></DialogHeader>
      <form onSubmit={create}>
        <div className="mt-5 space-y-2"><Label htmlFor="new-workspace-name">Workspace name</Label><Input id="new-workspace-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Acme Engineering" maxLength={80} autoFocus required /></div>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        <DialogFooter><Button type="button" variant="outline" disabled={loading} onClick={() => changeOpen(false)}>Cancel</Button><Button type="submit" disabled={loading || !name.trim()}>{loading ? "Creating..." : "Create workspace"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
