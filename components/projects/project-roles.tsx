"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export type ProjectRole = { id: string; name: string; permissions: string[]; memberCount: number };
const options = [
  ["view_work", "View project work"], ["manage_tasks", "Manage tasks"], ["manage_documents", "Manage documents"],
  ["manage_decisions", "Manage decisions"], ["view_chat", "View project chat"], ["send_messages", "Send messages"],
  ["manage_channels", "Manage channels"], ["manage_members", "Manage members"], ["manage_roles", "Manage roles"], ["manage_github", "GitHub permission (not currently used)"],
] as const;
const groups = [
  { name: "Project work", keys: ["view_work", "manage_tasks", "manage_documents", "manage_decisions"] },
  { name: "Project chat", keys: ["view_chat", "send_messages", "manage_channels"] },
  { name: "Project administration", keys: ["manage_members", "manage_roles", "manage_github"] },
];

export default function ProjectRoles({ projectId, roles, canManage, grantablePermissions, yourRole, effectivePermissions }: { projectId: string; roles: ProjectRole[]; canManage: boolean; grantablePermissions: string[] | null; yourRole: string; effectivePermissions: string[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRole | null>(null);

  function edit(role?: ProjectRole) { setEditing(role?.id ?? null); setName(role?.name ?? ""); setPermissions(role?.permissions ?? []); setError(""); setOpen(true); }
  async function send(method: string, body: object) {
    const response = await fetch(`/api/v1/projects/${encodeURIComponent(projectId)}/roles`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Unable to update the role.");
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing && !window.confirm(`Save changes to the “${name}” role? This changes access for all members assigned to this project role. Workspace admins retain access and workspace viewers remain read-only.`)) return;
    setBusy(true); setError("");
    try { await send(editing ? "PATCH" : "POST", { ...(editing ? { roleId: editing } : {}), name, permissions }); setOpen(false); router.refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to save the role."); }
    finally { setBusy(false); }
  }
  async function confirmRemove() {
    if (!deleteTarget) return;
    setBusy(true); setError("");
    try { await send("DELETE", { roleId: deleteTarget.id }); setDeleteTarget(null); router.refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to remove the role."); setDeleteTarget(null); }
    finally { setBusy(false); }
  }
  return <div className="space-y-6">
    <section className="rounded-xl border border-border bg-card p-5 sm:p-6 text-sm" aria-label="Your project access">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3"><div className="flex items-center gap-2"><Shield aria-hidden="true" className="size-4 text-muted-foreground" /><h2 className="text-base font-semibold">Your project access</h2></div><Badge variant="secondary">{yourRole}</Badge></div>
      <div className="mt-4">{effectivePermissions.length ? <div className="flex flex-wrap gap-1.5">{effectivePermissions.map((permission) => <Badge key={permission} variant="outline" className="font-normal">{options.find(([key]) => key === permission)?.[1] ?? permission}</Badge>)}</div> : <p className="text-muted-foreground">No project permissions granted.</p>}</div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">Some actions also depend on the item or its author. GitHub repository access is checked separately; the GitHub role permission does not currently grant integration access.</p>
    </section>

    <section className="rounded-xl border border-border bg-card p-5 sm:p-6" aria-label="Project roles">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4"><div className="min-w-0"><h2 className="text-lg font-semibold">Project roles</h2><p className="mt-1 text-sm text-muted-foreground">Roles apply within this project. Workspace admins access every project; viewers remain read-only.</p></div>{canManage && <Button type="button" variant="outline" size="sm" onClick={() => edit()}><Plus className="size-4" /> Create role</Button>}</div>
      {error && !open && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
      <ul className="divide-y divide-border">{roles.map((role) => {
        const isDefaultRole = ["Member", "Viewer"].includes(role.name);
        return <li key={role.id} className="py-4 last:pb-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">{role.name}</span>
            {isDefaultRole && <Badge variant="outline" className="text-xs font-normal text-muted-foreground">Default</Badge>}
            <span className="text-xs tabular-nums text-muted-foreground">{role.memberCount} {role.memberCount === 1 ? "member" : "members"}</span>
            {canManage && <div className="ml-auto flex gap-1"><Button type="button" variant="ghost" size="sm" onClick={() => edit(role)} disabled={busy}>Edit</Button>{!isDefaultRole && <Button type="button" variant="ghost" size="sm" onClick={() => setDeleteTarget(role)} disabled={busy || role.memberCount > 0}>Delete</Button>}</div>}
          </div>
          {role.permissions.length ? <div className="mt-2.5 flex flex-wrap gap-1.5">{role.permissions.map((permission) => <Badge key={permission} variant="secondary" className="font-normal">{options.find(([key]) => key === permission)?.[1] ?? permission}</Badge>)}</div> : <p className="mt-2 text-xs text-muted-foreground">No permissions selected</p>}
        </li>;
      })}</ul>
    </section>

    <Dialog open={open && canManage} onOpenChange={(value) => { if (!busy) setOpen(value); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit role" : "Create role"}</DialogTitle>
          <DialogDescription>Set the role name and choose what assigned project members can do.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="mt-4 space-y-4">
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <label className="block space-y-2 text-sm font-medium">Role name<Input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required /></label>
          <details className="rounded-lg border border-input">
            <summary className="cursor-pointer px-3 py-2.5 text-sm font-medium">Permissions ({permissions.length} selected)</summary>
            <div className="space-y-4 border-t border-border p-3">
              {groups.map((group) => <fieldset key={group.name} className="space-y-2">
                <legend className="text-sm font-medium">{group.name}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {options.filter(([key]) => group.keys.includes(key)).map(([key, label]) => <label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={permissions.includes(key)} disabled={grantablePermissions !== null && !grantablePermissions.includes(key)} onChange={(event) => setPermissions(event.target.checked ? [...permissions, key] : permissions.filter((item) => item !== key))} /><span>{label}</span></label>)}
                </div>
              </fieldset>)}
            </div>
          </details>
          <p className="text-xs leading-5 text-muted-foreground">Managing work requires “View project work.” Sending messages or managing channels requires “View project chat.” Workspace viewers remain read-only. Delegated managers can grant only permissions they hold.</p>
          <p className="text-xs leading-5 text-muted-foreground">GitHub connections are managed by workspace admins; repository access is checked separately for each user. The GitHub permission listed here does not currently control that integration.</p>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save role"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <ConfirmDialog
      open={Boolean(deleteTarget)}
      onOpenChange={(next) => { if (!next) setDeleteTarget(null); }}
      title="Delete project role?"
      description={`Delete the “${deleteTarget?.name ?? ""}” role from this project?`}
      confirmLabel={busy ? "Deleting..." : "Delete role"}
      busy={busy}
      onConfirm={confirmRemove}
    />
  </div>;
}
