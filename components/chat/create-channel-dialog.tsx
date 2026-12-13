"use client";

import { useState } from "react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";

interface CreateChannelDialogProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  onCreated: (channel: { id: string; name: string; description: string | null; projectId: string | null; isDefault: boolean }) => void;
  workspaceWrite: boolean;
  projects: { id: string; name: string; canManage: boolean }[];
  initialProjectId?: string;
  lockProject?: boolean;
  beforeCreate?: (projectId: string | null) => boolean;
}

export default function CreateChannelDialog({
  open,
  setOpen,
  onCreated,
  workspaceWrite,
  projects,
  initialProjectId,
  lockProject,
  beforeCreate,
}: CreateChannelDialogProps) {
  const [projectId, setProjectId] = useState(initialProjectId ?? (workspaceWrite ? "" : projects.find((project) => project.canManage)?.id ?? ""));
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const create = async () => {
    if (!name.trim() || (beforeCreate && !beforeCreate(projectId || null))) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: projectId || null,
          name: name.trim(),
          description: description.trim() || null,
        }),
      });
      if (res.ok) {
        const channel = await res.json();
        setName("");
        setDescription("");
        setOpen(false);
        onCreated(channel);
      } else {
        const body = await res.json().catch(() => null);
        setError(body?.error || "Could not create the channel. Please try again.");
      }
    } catch {
      setError("Could not create the channel. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!loading) setOpen(value); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">New channel</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Choose where the channel belongs. Its location determines who can read the conversation.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => { event.preventDefault(); void create(); }}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2"><Label htmlFor="channel-scope">Location</Label><select id="channel-scope" value={projectId} disabled={lockProject} onChange={(event) => setProjectId(event.target.value)} className="rounded-md border bg-background px-3 py-2 text-sm">{workspaceWrite && !lockProject && <option value="">Workspace ? all members</option>}{projects.filter((project) => project.canManage && (!lockProject || project.id === initialProjectId)).map((project) => <option key={project.id} value={project.id}>Project ? {project.name}</option>)}</select><p className="text-xs leading-5 text-muted-foreground">{projectId ? "Visible to workspace admins and project members with chat access." : "Visible to all workspace members."}</p></div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="channel-name">Channel name</Label>
            <Input
              id="channel-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. general"
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="channel-description">Description</Label>
            <Input
              id="channel-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this channel about?"
            />
          </div>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={loading} onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading || !name.trim()}>
            {loading ? "Creating..." : "Create channel"}
          </Button>
        </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
