"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type ProjectRole = { id: string; name: string; permissions: string[]; memberCount: number };
const options = [
  ["view_work", "View project work"], ["manage_tasks", "Manage tasks"], ["manage_documents", "Manage documents"],
  ["manage_decisions", "Manage decisions"], ["view_chat", "View project chat"], ["send_messages", "Send messages"],
  ["manage_channels", "Manage channels"], ["manage_members", "Manage members"], ["manage_roles", "Manage roles"], ["manage_github", "Manage GitHub"],
] as const;

export default function ProjectRoles({ projectId, roles, canManage, grantablePermissions }: { projectId: string; roles: ProjectRole[]; canManage: boolean; grantablePermissions: string[] | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);

  function edit(role?: ProjectRole) { setEditing(role?.id ?? null); setName(role?.name ?? ""); setPermissions(role?.permissions ?? []); setError(""); setOpen(true); }
  async function send(method: string, body: object) {
    const response = await fetch(`/api/v1/projects/${encodeURIComponent(projectId)}/roles`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Unable to update the role.");
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing && !window.confirm(`Save changes to the “${name}” role? This changes permissions for its assigned project members.`)) return;
    setBusy(true); setError("");
    try { await send(editing ? "PATCH" : "POST", { ...(editing ? { roleId: editing } : {}), name, permissions }); setOpen(false); router.refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to save the role."); }
    finally { setBusy(false); }
  }
  async function remove(roleId: string) {
    const role = roles.find((item) => item.id === roleId);
    if (!role || !window.confirm(`Delete the “${role.name}” project role?`)) return;
    setBusy(true); setError("");
    try { await send("DELETE", { roleId }); router.refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to remove the role."); }
    finally { setBusy(false); }
  }
  return <section className="mt-10 border-t border-border pt-6" aria-label="Project roles">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-medium">Project roles</h3><p className="mt-2 text-sm text-muted-foreground">Choose permissions for each role. Workspace admins always have full access.</p></div>{canManage && <Button type="button" variant="outline" size="sm" onClick={() => edit()}>Create role</Button>}</div>
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    <ul className="mt-4 divide-y divide-border border-y border-border">{roles.map((role) => <li key={role.id} className="py-4"><div className="flex flex-wrap items-center gap-3"><span className="font-medium text-sm">{role.name}</span><span className="text-xs text-muted-foreground">{role.memberCount} {role.memberCount === 1 ? "member" : "members"}</span>{canManage && <div className="ml-auto flex gap-1"><Button type="button" variant="ghost" size="sm" onClick={() => edit(role)} disabled={busy}>Edit</Button><Button type="button" variant="ghost" size="sm" onClick={() => void remove(role.id)} disabled={busy || role.memberCount > 0 || ["Member", "Viewer"].includes(role.name)}>Delete</Button></div>}</div><p className="mt-2 text-xs leading-6 text-muted-foreground">{role.permissions.length ? role.permissions.map((permission) => options.find(([key]) => key === permission)?.[1] ?? permission).join(", ") : "No permissions selected"}</p></li>)}</ul>
    {open && canManage && <form onSubmit={save} className="mt-5 space-y-4 rounded-md border border-border p-4"><h4 className="font-medium">{editing ? "Edit role" : "Create role"}</h4><label className="block space-y-2 text-sm font-medium">Role name<Input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required /></label><details className="rounded-md border border-input"><summary className="cursor-pointer px-3 py-2 text-sm font-medium">Permissions ({permissions.length} selected)</summary><fieldset className="grid gap-3 border-t border-border p-3 sm:grid-cols-2"><legend className="sr-only">Choose permissions</legend>{options.map(([key, label]) => <label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={permissions.includes(key)} disabled={grantablePermissions !== null && !grantablePermissions.includes(key)} onChange={(event) => setPermissions(event.target.checked ? [...permissions, key] : permissions.filter((item) => item !== key))} />{label}</label>)}</fieldset></details><p className="text-xs leading-5 text-muted-foreground">Managing work requires “View project work.” Sending messages or managing channels requires “View project chat.” Workspace viewers remain read-only.</p><div className="flex gap-2"><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save role"}</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button></div></form>}
  </section>;
}
