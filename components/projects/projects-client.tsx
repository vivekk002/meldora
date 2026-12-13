"use client";

import { announceContextChange } from "@/lib/context-change";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { FolderKanban, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ProjectRoles, { type ProjectRole } from "@/components/projects/project-roles";

type WorkspaceMember = { userId: string; workspaceRole: string; name: string | null; email: string };
type Project = { id: string; name: string; description: string | null; isDefault: boolean; canViewWork: boolean; canManageMembers: boolean; canManageRoles: boolean; grantablePermissions: string[] | null; roles: ProjectRole[]; members: { userId: string; name: string | null; email: string; roleId: string; roleName: string }[] };
type Props = { isAdmin: boolean; requestedProjectId?: string; activeProjectId?: string; projects: Project[]; workspaceMembers: WorkspaceMember[] };

export default function ProjectsClient({ isAdmin, requestedProjectId, activeProjectId, projects, workspaceMembers }: Props) {
  const router = useRouter();
  const selected = requestedProjectId ? projects.find((project) => project.id === requestedProjectId) : undefined;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [memberRoles, setMemberRoles] = useState<Record<string, "Member" | "Viewer">>({});
  const [addingId, setAddingId] = useState("");
  const [addingRoleId, setAddingRoleId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [syncFailed, setSyncFailed] = useState(false);
  useEffect(() => {
    if (!showCreate || !(name.trim() || description.trim() || memberIds.length)) return;
    const beforeContext = (event: Event) => { if (!window.confirm("Your new project details are not saved. Switch anyway?")) event.preventDefault(); };
    window.addEventListener("meldora:before-context-change", beforeContext);
    return () => window.removeEventListener("meldora:before-context-change", beforeContext);
  }, [showCreate, name, description, memberIds]);
  const needsSync = Boolean(requestedProjectId && selected?.canViewWork && requestedProjectId !== activeProjectId);
  useEffect(() => {
    if (!needsSync || !requestedProjectId) return;
    let cancelled = false;
    setSyncFailed(false);
    void fetch("/api/v1/projects/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: requestedProjectId }) })
      .then((response) => { if (!response.ok) throw new Error(); if (!cancelled) { announceContextChange(); window.location.reload(); } })
      .catch(() => { if (!cancelled) { setSyncFailed(true); setError("Could not open this project. Check your access and try again."); } });
    return () => { cancelled = true; };
  }, [needsSync, requestedProjectId]);

  async function call(url: string, method: string, body: object) {
    const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "The request could not be completed.");
    return data;
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const project = await call("/api/v1/projects", "POST", { name, description, memberIds, memberRoles: Object.fromEntries(memberIds.filter((id) => memberRoles[id]).map((id) => [id, memberRoles[id]])) });
      setName(""); setDescription(""); setMemberIds([]); setMemberRoles({}); setShowCreate(false);
      router.push(`/dashboard/projects?project=${encodeURIComponent(project.id)}`); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to create project."); }
    finally { setBusy(false); }
  }

  async function openProject(projectId: string) {
    if (!window.dispatchEvent(new Event("meldora:before-context-change", { cancelable: true }))) return;
    setBusy(true); setError("");
    try {
      if (projectId !== activeProjectId) await call("/api/v1/projects/active", "POST", { projectId });
      announceContextChange();
      window.location.assign("/dashboard/project");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to open project."); setBusy(false); }
  }

  async function updateMember(userId: string, operation: "add" | "remove" | "change", roleId?: string) {
    if (!selected) return;
    const member = selected.members.find((item) => item.userId === userId);
    if (operation === "remove" && (!member || !window.confirm(`Remove ${member.name || member.email} from ${selected.name}? They may lose access to this project's work and chat. Workspace admins retain access.`))) return;
    if (operation === "change") {
      const role = selected.roles.find((item) => item.id === roleId);
      if (!member || !role || member.roleId === roleId || !window.confirm(`Change ${member.name || member.email}'s role from ${member.roleName} to ${role.name} in ${selected.name}? This changes their project permissions.`)) return;
    }
    setBusy(true); setError("");
    try {
      await call(`/api/v1/projects/${encodeURIComponent(selected.id)}/members`, operation === "remove" ? "DELETE" : operation === "change" ? "PATCH" : "POST", { userId, ...(roleId ? { roleId } : {}) });
      setAddingId(""); setAddingRoleId(""); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to update project members."); }
    finally { setBusy(false); }
  }

  const available = selected ? workspaceMembers.filter((member) => !selected.members.some((item) => item.userId === member.userId)) : [];
  return <div className="mx-auto flex w-full max-w-6xl flex-col gap-7">
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
      <div><p className="text-sm text-muted-foreground">{requestedProjectId ? "Project" : "Workspace"}</p><h1 className="mt-2 text-3xl font-medium sm:text-4xl">{requestedProjectId ? "Members and roles" : "Projects"}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">{requestedProjectId ? "Manage access to this project." : "Choose a project to see its work, decisions and conversations."}</p></div>
      {isAdmin && !requestedProjectId && <Button type="button" onClick={() => { setShowCreate(!showCreate); setError(""); }}><Plus aria-hidden="true" className="size-4" /> {showCreate ? "Close" : "Create project"}</Button>}
    </header>

    {error && <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
    {showCreate && isAdmin && <form onSubmit={create} className="space-y-5 border-b border-border pb-7">
      <h2 className="text-xl font-medium">Create a project</h2>
      <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm font-medium">Project name<Input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required /></label><label className="space-y-2 text-sm font-medium">Description <span className="font-normal text-muted-foreground">(optional)</span><Input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} /></label></div>
      <fieldset><legend className="text-sm font-medium">Add workspace members</legend><p className="mt-1 text-sm text-muted-foreground">Select people and their initial roles now or add them later. Custom roles can be created after the project. Workspace admins can access all projects.</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{workspaceMembers.map((member) => <div key={member.userId} className="flex items-center gap-3 rounded-md border border-border px-3 py-2 text-sm"><label className="flex min-w-0 flex-1 items-center gap-3"><input type="checkbox" checked={memberIds.includes(member.userId)} onChange={(event) => setMemberIds(event.target.checked ? [...memberIds, member.userId] : memberIds.filter((id) => id !== member.userId))} /><span className="min-w-0 truncate">{member.name || member.email}</span></label>{memberIds.includes(member.userId) && <select aria-label={`Initial role for ${member.name || member.email}`} value={memberRoles[member.userId] ?? (member.workspaceRole === "VIEWER" ? "Viewer" : "Member")} onChange={(event) => setMemberRoles({ ...memberRoles, [member.userId]: event.target.value as "Member" | "Viewer" })} className="h-9 rounded-md border border-input bg-background px-2 text-sm"><option value="Member" disabled={member.workspaceRole === "VIEWER"}>Member</option><option value="Viewer">Viewer</option></select>}</div>)}</div></fieldset>
      <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create project"}</Button>
    </form>}
    {!requestedProjectId ? <section aria-labelledby="project-list-heading" className="max-w-4xl">
      <div className="mb-4 flex items-baseline justify-between gap-3"><h2 id="project-list-heading" className="text-base font-semibold">Your projects</h2><span className="text-sm text-muted-foreground">{projects.length} {projects.length === 1 ? "project" : "projects"}</span></div>
      {projects.length === 0 ? <div className="rounded-lg border border-dashed px-5 py-8"><h3 className="font-medium">No projects yet</h3><p className="mt-2 text-sm text-muted-foreground">{isAdmin ? "Create a project to give your team a place to work." : "Ask a workspace admin to add you to a project."}</p>{isAdmin && <Button type="button" variant="outline" className="mt-4" onClick={() => setShowCreate(true)}><Plus className="size-4" /> Create project</Button>}</div> : <ul className="divide-y divide-border overflow-hidden rounded-lg border bg-card">{projects.map((project) => <li key={project.id} className="flex flex-wrap items-center gap-3 px-4 py-4 sm:flex-nowrap sm:px-5"><span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><FolderKanban aria-hidden="true" className="size-5" /></span><div className="min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-auto"><div className="flex flex-wrap items-center gap-2"><span className="min-w-0 truncate font-medium">{project.name}</span>{project.isDefault && <span className="rounded border px-1.5 py-0.5 text-xs text-muted-foreground">Default</span>}</div>{project.description && <p className="mt-1 break-words text-sm text-muted-foreground">{project.description}</p>}</div><div className="ml-auto flex flex-wrap items-center gap-2"><Link href={`/dashboard/projects?project=${encodeURIComponent(project.id)}`} className="inline-flex min-h-10 items-center rounded-md px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring" aria-label={`Members and roles for ${project.name}`}>Members</Link>{project.canViewWork && <Button type="button" variant="outline" className="min-h-10" disabled={busy || needsSync} onClick={() => void openProject(project.id)} aria-label={`Open ${project.name}`}>Open project</Button>}</div></li>)}</ul>}
    </section> :
      <section aria-label="Project settings" className="min-w-0">{needsSync ? <p className="text-sm text-muted-foreground">{syncFailed ? "Choose another project or refresh to retry." : "Opening project…"}</p> : selected ? <><div className="border-b border-border pb-5"><h2 className="text-2xl font-medium">{selected.name}</h2>{selected.description && <p className="mt-2 text-sm leading-6 text-muted-foreground">{selected.description}</p>}{selected.canViewWork && <Link className="mt-3 inline-block text-sm text-primary underline underline-offset-4" href="/dashboard/project">Open project overview</Link>}</div><div className="mt-6 flex items-center gap-2"><Users aria-hidden="true" className="size-4 text-muted-foreground" /><h3 className="font-medium">Project members</h3><span className="text-sm text-muted-foreground">{selected.members.length}</span></div><p className="mt-2 text-sm text-muted-foreground">Workspace admins have access even if they are not listed here. Workspace viewers remain read-only.</p>
        {selected.members.length === 0 ? <p className="mt-5 text-sm text-muted-foreground">No members added yet.</p> : <ul className="mt-4 divide-y divide-border border-y border-border">{selected.members.map((member) => <li key={member.userId} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{member.name || member.email}</p><p className="truncate text-xs text-muted-foreground">{member.email}</p></div>{selected.canManageMembers ? <select aria-label={`Role for ${member.name || member.email}`} value={member.roleId} disabled={busy} onChange={(event) => void updateMember(member.userId, "change", event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">{selected.roles.map((role) => <option key={role.id} value={role.id} disabled={selected.grantablePermissions !== null && !role.permissions.every((permission) => selected.grantablePermissions!.includes(permission)) && role.id !== member.roleId}>{role.name}</option>)}</select> : <span className="text-xs text-muted-foreground">{member.roleName}</span>}{selected.canManageMembers && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void updateMember(member.userId, "remove")} aria-label={`Remove ${member.name || member.email} from ${selected.name}`}>Remove</Button>}</li>)}</ul>}
        {selected.canManageMembers && available.length > 0 && <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); if (addingId) void updateMember(addingId, "add", addingRoleId || undefined); }}><label htmlFor="project-member" className="flex min-w-48 flex-1 flex-col gap-2 text-sm font-medium">Add a workspace member<select id="project-member" value={addingId} onChange={(event) => setAddingId(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Select a member</option>{available.map((member) => <option key={member.userId} value={member.userId}>{member.name || member.email}</option>)}</select></label><label className="flex min-w-36 flex-col gap-2 text-sm font-medium">Project role<select value={addingRoleId} onChange={(event) => setAddingRoleId(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Default role</option>{selected.roles.map((role) => <option key={role.id} value={role.id} disabled={selected.grantablePermissions !== null && !role.permissions.every((permission) => selected.grantablePermissions!.includes(permission))}>{role.name}</option>)}</select></label><Button type="submit" disabled={busy || !addingId}>Add member</Button></form>}
        <ProjectRoles key={selected.id} projectId={selected.id} roles={selected.roles} canManage={selected.canManageRoles} grantablePermissions={selected.grantablePermissions} />
      </> : <p className="text-sm text-muted-foreground">This project isn’t available in the current workspace.</p>}</section>}
  </div>;
}
