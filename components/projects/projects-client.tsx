"use client";

import { announceContextChange } from "@/lib/context-change";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, FolderKanban, Github, Plus, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NativeSelect } from "@/components/ui/native-select";
import ProjectRoles, { type ProjectRole } from "@/components/projects/project-roles";

type WorkspaceMember = { userId: string; workspaceRole: string; name: string | null; email: string };
type RepoOption = { id: string; fullName: string; htmlUrl: string; defaultBranch: string | null };
type Project = { id: string; name: string; description: string | null; isDefault: boolean; canViewWork: boolean; canManageMembers: boolean; canManageRoles: boolean; yourRole: string; effectivePermissions: string[]; grantablePermissions: string[] | null; repositories: RepoOption[]; roles: ProjectRole[]; members: { userId: string; name: string | null; email: string; roleId: string; roleName: string }[] };
type Props = { isAdmin: boolean; requestedProjectId?: string; activeProjectId?: string; projects: Project[]; workspaceMembers: WorkspaceMember[]; workspaceRepositories: RepoOption[] };

export default function ProjectsClient({ isAdmin, requestedProjectId, activeProjectId, projects, workspaceMembers, workspaceRepositories }: Props) {
  const router = useRouter();
  const selected = requestedProjectId ? projects.find((project) => project.id === requestedProjectId) : undefined;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [memberRoles, setMemberRoles] = useState<Record<string, "Member" | "Viewer">>({});
  const [repoIds, setRepoIds] = useState<string[]>([]);
  const [addingRepoId, setAddingRepoId] = useState("");
  const [addingId, setAddingId] = useState("");
  const [addingRoleId, setAddingRoleId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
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
      const project = await call("/api/v1/projects", "POST", { name, description, memberIds, memberRoles: Object.fromEntries(memberIds.filter((id) => memberRoles[id]).map((id) => [id, memberRoles[id]])), repositoryMappingIds: repoIds });
      setName(""); setDescription(""); setMemberIds([]); setMemberRoles({}); setRepoIds([]); setShowCreate(false);
      router.push(`/dashboard/projects?project=${encodeURIComponent(project.id)}`); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to create project."); }
    finally { setBusy(false); }
  }

  async function updateRepository(repositoryMappingId: string, operation: "add" | "remove") {
    if (!selected || !repositoryMappingId) return;
    const repo = selected.repositories.find((item) => item.id === repositoryMappingId);
    if (operation === "remove" && !window.confirm(`Disconnect ${repo?.fullName || "this repository"} from ${selected.name}? It will stay connected to your workspace.`)) return;
    setBusy(true); setError("");
    try {
      await call(`/api/v1/projects/${encodeURIComponent(selected.id)}/repositories`, operation === "remove" ? "DELETE" : "POST", { repositoryMappingId });
      setAddingRepoId(""); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to update project repositories."); }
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
      if (!member || !role || member.roleId === roleId || !window.confirm(`Change ${member.name || member.email}'s role from ${member.roleName} to ${role.name} in ${selected.name}? Their project work and chat access may change. Workspace admins retain access; workspace viewers remain read-only.`)) return;
    }
    setBusy(true); setError("");
    try {
      await call(`/api/v1/projects/${encodeURIComponent(selected.id)}/members`, operation === "remove" ? "DELETE" : operation === "change" ? "PATCH" : "POST", { userId, ...(roleId ? { roleId } : {}) });
      setAddingId(""); setAddingRoleId(""); if (operation === "add") setAddMemberOpen(false); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to update project members."); }
    finally { setBusy(false); }
  }

  const available = selected ? workspaceMembers.filter((member) => !selected.members.some((item) => item.userId === member.userId)) : [];
  const initials = (nameValue: string | null, emailValue: string) => nameValue?.split(" ").filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || emailValue.slice(0, 2).toUpperCase();

  return <div className="flex w-full max-w-7xl min-w-0 flex-col gap-5">
    {requestedProjectId && <Link href="/dashboard/projects" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> All projects</Link>}
    <header className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">{requestedProjectId ? (selected?.name || "Project") : "Workspace"}</p>
        <h1 className="mt-0.5 text-balance text-2xl font-semibold tracking-tight text-foreground">{requestedProjectId ? "Members and roles" : "Projects"}</h1>
        <p className="mt-1 max-w-2xl text-pretty text-sm text-muted-foreground">{requestedProjectId ? (selected?.description || "Manage project access, members and custom roles.") : "Choose a project to see its work, decisions and conversations."}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        {requestedProjectId && selected?.canViewWork && !needsSync && <Button asChild size="sm" variant="outline" className="h-9"><Link href="/dashboard/project">Project overview <ArrowUpRight className="size-4" /></Link></Button>}
        {isAdmin && !requestedProjectId && <Button type="button" size="sm" className="h-9" onClick={() => { setShowCreate(!showCreate); setError(""); }}><Plus aria-hidden="true" className="size-4" /> {showCreate ? "Close" : "Create project"}</Button>}
      </div>
    </header>

    {error && <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
    {showCreate && isAdmin && <form onSubmit={create} className="space-y-4 rounded-xl border border-border bg-card p-5">
      <h2 className="text-base font-semibold">Create a project</h2>
      <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-1.5 text-sm font-medium">Project name<Input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required /></label><label className="space-y-1.5 text-sm font-medium">Description <span className="font-normal text-muted-foreground">(optional)</span><Input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} /></label></div>
      <fieldset><legend className="text-sm font-medium">Add workspace members</legend><p className="mt-1 text-xs text-muted-foreground">Select people and their initial roles now or add them later. Custom roles can be created after the project. Workspace admins can access all projects.</p><div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{workspaceMembers.map((member) => <div key={member.userId} className="flex items-center gap-3 rounded-md border border-border px-3 py-2 text-sm"><label className="flex min-w-0 flex-1 items-center gap-3"><input type="checkbox" checked={memberIds.includes(member.userId)} onChange={(event) => setMemberIds(event.target.checked ? [...memberIds, member.userId] : memberIds.filter((id) => id !== member.userId))} /><span className="min-w-0 truncate">{member.name || member.email}</span></label>{memberIds.includes(member.userId) && <NativeSelect aria-label={`Initial role for ${member.name || member.email}`} value={memberRoles[member.userId] ?? (member.workspaceRole === "VIEWER" ? "Viewer" : "Member")} onChange={(event) => setMemberRoles({ ...memberRoles, [member.userId]: event.target.value as "Member" | "Viewer" })}><option value="Member" disabled={member.workspaceRole === "VIEWER"}>Member</option><option value="Viewer">Viewer</option></NativeSelect>}</div>)}</div></fieldset>
      {workspaceRepositories.length > 0 && (
        <fieldset>
          <legend className="text-sm font-medium">GitHub repositories <span className="font-normal text-muted-foreground">(optional)</span></legend>
          <p className="mt-1 text-xs text-muted-foreground">Connect one or more active workspace repositories. You can change this later in project settings.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {workspaceRepositories.map((repo) => (
              <label key={repo.id} className="flex min-w-0 items-center gap-2.5 rounded-md border border-border px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={repoIds.includes(repo.id)}
                  onChange={(event) => setRepoIds(event.target.checked ? [...repoIds, repo.id] : repoIds.filter((id) => id !== repo.id))}
                />
                <Github className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 truncate">{repo.fullName}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Button type="submit" size="sm" disabled={busy}>{busy ? "Creating…" : "Create project"}</Button>
    </form>}
    {!requestedProjectId ? <section aria-labelledby="project-list-heading" className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-3"><h2 id="project-list-heading" className="text-sm font-medium text-muted-foreground">Your projects <span className="ml-1 tabular-nums text-foreground/70">{projects.length}</span></h2></div>
      {projects.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-card px-5 py-6"><h3 className="font-medium">{isAdmin ? "No projects yet" : "No projects available"}</h3><p className="mt-2 text-sm text-muted-foreground">{isAdmin ? "Create a project to give your team a place to work." : "Ask a workspace admin to add you to a project."}</p>{isAdmin && <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => setShowCreate(true)}><Plus className="size-4" /> Create project</Button>}</div> : <ul className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">{projects.map((project) => <li key={project.id} className="flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/35"><div className="flex items-start gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground"><FolderKanban aria-hidden="true" className="size-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="min-w-0 truncate text-sm font-semibold text-foreground">{project.name}</span>{project.isDefault && <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">Default</span>}</div><p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{project.description || "Shared project workspace for tasks, documents, and decisions."}</p></div></div><div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3"><Link href={`/dashboard/projects?project=${encodeURIComponent(project.id)}`} className="inline-flex h-8 items-center rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring" aria-label={`Members and roles for ${project.name}`}>Members</Link>{project.canViewWork && <Button type="button" variant="outline" size="sm" className="h-8" disabled={busy || needsSync} onClick={() => void openProject(project.id)} aria-label={`Open ${project.name}`}>Open project</Button>}</div></li>)}</ul>}
    </section> :
      <section aria-label="Project settings" className="min-w-0">{needsSync ? <p className="text-sm text-muted-foreground">{syncFailed ? "Choose another project or refresh to retry." : "Opening project…"}</p> : selected ? <div className="space-y-5"><div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(21rem,1fr)]">
        <section aria-labelledby="project-members-heading" className="min-w-0 rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2"><Users aria-hidden="true" className="size-4 text-muted-foreground" /><h2 id="project-members-heading" className="text-lg font-semibold">Project members <span className="ml-1 text-sm font-normal tabular-nums text-muted-foreground">{selected.members.length}</span></h2></div>
              <p className="mt-1 text-sm text-muted-foreground">Workspace admins have access even if not listed here. Viewers remain read-only.</p>
            </div>
            {selected.canManageMembers && available.length > 0 && <Button type="button" size="sm" onClick={() => { setError(""); setAddMemberOpen(true); }}><UserPlus className="size-4" /> Add member</Button>}
          </div>
          {selected.members.length === 0 ? <div className="mt-4 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground"><p>No members added to this project yet.</p>{selected.canManageMembers && available.length > 0 && <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setAddMemberOpen(true)}><UserPlus className="size-4" /> Add first member</Button>}</div> : <ul className="divide-y divide-border">{selected.members.map((member) => <li key={member.userId} className="flex flex-wrap items-center gap-3 py-3.5 last:pb-0 sm:flex-nowrap"><div className="flex min-w-0 flex-1 basis-full items-center gap-3 sm:basis-auto"><span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">{initials(member.name, member.email)}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{member.name || member.email}</p>{member.name && <p className="truncate text-xs text-muted-foreground">{member.email}</p>}</div></div><div className="ml-auto flex shrink-0 items-center gap-2">{selected.canManageMembers ? <NativeSelect aria-label={`Role for ${member.name || member.email}`} value={member.roleId} disabled={busy} onChange={(event) => void updateMember(member.userId, "change", event.target.value)}>{selected.roles.map((role) => <option key={role.id} value={role.id} disabled={selected.grantablePermissions !== null && !role.permissions.every((permission) => selected.grantablePermissions!.includes(permission)) && role.id !== member.roleId}>{role.name}</option>)}</NativeSelect> : <span className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">{member.roleName}</span>}{selected.canManageMembers && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void updateMember(member.userId, "remove")} aria-label={`Remove ${member.name || member.email} from ${selected.name}`}>Remove</Button>}</div></li>)}</ul>}
          {selected.canManageMembers && available.length === 0 && <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">All workspace members already have a role in this project.</p>}
        </section>
        <ProjectRoles key={selected.id} projectId={selected.id} roles={selected.roles} canManage={selected.canManageRoles} grantablePermissions={selected.grantablePermissions} yourRole={selected.yourRole} effectivePermissions={selected.effectivePermissions} />
      </div>
      <section aria-labelledby="project-github-heading" className="min-w-0 rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Github aria-hidden="true" className="size-4 text-muted-foreground" />
              <h2 id="project-github-heading" className="text-lg font-semibold">
                GitHub repositories <span className="ml-1 text-sm font-normal tabular-nums text-muted-foreground">{selected.repositories.length}</span>
              </h2>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">Choose which workspace repositories appear inside this project&apos;s GitHub view.</p>
          </div>
          {selected.canViewWork && (
            <Button asChild size="sm" variant="outline">
              <Link href="/dashboard/project/github">Open project GitHub <ArrowUpRight className="size-4" /></Link>
            </Button>
          )}
        </div>
        {selected.repositories.length > 0 ? (
          <ul className="divide-y divide-border">
            {selected.repositories.map((repo) => (
              <li key={repo.id} className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Github className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <a href={repo.htmlUrl} target="_blank" rel="noopener noreferrer" className="truncate text-sm font-medium text-foreground underline-offset-4 hover:text-primary hover:underline">
                    {repo.fullName}
                  </a>
                  {repo.defaultBranch && <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{repo.defaultBranch}</span>}
                </div>
                {isAdmin && (
                  <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void updateRepository(repo.id, "remove")}>
                    Disconnect
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">No repositories connected to this project yet.</p>
        )}
        {isAdmin && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
            {workspaceRepositories.filter((repo) => !selected.repositories.some((linked) => linked.id === repo.id)).length > 0 ? (
              <>
                <NativeSelect
                  aria-label="Connect a workspace repository"
                  value={addingRepoId}
                  onChange={(event) => setAddingRepoId(event.target.value)}
                  wrapperClassName="min-w-52 flex-1 sm:max-w-xs"
                >
                  <option value="">Select a repository…</option>
                  {workspaceRepositories
                    .filter((repo) => !selected.repositories.some((linked) => linked.id === repo.id))
                    .map((repo) => (
                      <option key={repo.id} value={repo.id}>{repo.fullName}</option>
                    ))}
                </NativeSelect>
                <Button type="button" size="sm" disabled={!addingRepoId || busy} onClick={() => void updateRepository(addingRepoId, "add")}>
                  <Plus className="size-4" /> Connect
                </Button>
              </>
            ) : workspaceRepositories.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No active repositories in this workspace yet. <Link href="/dashboard/github" className="text-primary underline underline-offset-4">Open Workspace GitHub</Link> to connect one.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">All active workspace repositories are already connected to this project.</p>
            )}
          </div>
        )}
      </section></div> : <p className="text-sm text-muted-foreground">This project isn’t available in the current workspace.</p>}</section>}
    {selected && selected.canManageMembers && <Dialog open={addMemberOpen} onOpenChange={(open) => { if (!busy) setAddMemberOpen(open); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add project member</DialogTitle>
          <DialogDescription>Choose a workspace member and assign their role in {selected.name}.</DialogDescription>
        </DialogHeader>
        <form className="mt-4 space-y-4" onSubmit={(event) => { event.preventDefault(); if (addingId) void updateMember(addingId, "add", addingRoleId || undefined); }}>
          <div className="flex flex-col gap-2"><label htmlFor="project-member" className="text-sm font-medium">Workspace member</label><Select value={addingId || undefined} onValueChange={setAddingId}><SelectTrigger id="project-member" className="w-full"><SelectValue placeholder="Select a member" /></SelectTrigger><SelectContent>{available.map((member) => <SelectItem key={member.userId} value={member.userId}>{member.name || member.email}</SelectItem>)}</SelectContent></Select></div>
          <div className="flex flex-col gap-2"><label htmlFor="project-member-role" className="text-sm font-medium">Project role</label><Select value={addingRoleId || "__default__"} onValueChange={(value) => setAddingRoleId(value === "__default__" ? "" : value)}><SelectTrigger id="project-member-role" className="w-full"><SelectValue placeholder="Default role" /></SelectTrigger><SelectContent><SelectItem value="__default__">Default role</SelectItem>{selected.roles.map((role) => <SelectItem key={role.id} value={role.id} disabled={selected.grantablePermissions !== null && !role.permissions.every((permission) => selected.grantablePermissions!.includes(permission))}>{role.name}</SelectItem>)}</SelectContent></Select></div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setAddMemberOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy || !addingId}>{busy ? "Adding…" : "Add member"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>}
  </div>;
}
