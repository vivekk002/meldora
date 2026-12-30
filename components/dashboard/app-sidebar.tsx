"use client";

import { announceContextChange } from "@/lib/context-change";

import { useState } from "react";
import Link from "./intent-link";
import { usePathname, useSearchParams } from "next/navigation";
import { BookOpenCheck, Check, CheckSquare, ChevronsUpDown, FileText, FolderKanban, Github, Globe, History, Home, Layers, Mail, MessageSquare, Plus, Settings, Users } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, useSidebar } from "@/components/ui/sidebar";
import { CreateWorkspaceDialog } from "./create-workspace-dialog";

const workspaceNavigation = [
  { name: "Overview", href: "/dashboard/workspace", icon: Home },
  { name: "Projects", href: "/dashboard/projects", icon: FolderKanban },
  { name: "Workspace chat", href: "/dashboard/chat", icon: MessageSquare },
  { name: "GitHub", href: "/dashboard/github", icon: Github },
];
const workspaceManagement = [
  { name: "Team", href: "/dashboard/team", icon: Users },
  { name: "Your invitations", href: "/dashboard/invitations", icon: Mail },
];
const projectNavigation = [
  { name: "Overview", href: "/dashboard/project", icon: Home },
  { name: "Tasks", href: "/dashboard/tasks", icon: CheckSquare },
  { name: "Documents", href: "/dashboard/documents", icon: FileText },
  { name: "Decisions", href: "/dashboard/decisions", icon: BookOpenCheck },
  { name: "GitHub", href: "/dashboard/project/github", icon: Github },
  { name: "Timeline", href: "/dashboard/timeline", icon: History },
];
function mayChangeContext() {
  return window.dispatchEvent(new Event("meldora:before-context-change", { cancelable: true }));
}

type Option = { id: string; name: string };
export function AppSidebar({ activeWorkspaceId, workspaces, activeProjectId, projects, chatProject }: { activeWorkspaceId?: string; workspaces: Option[]; activeProjectId?: string; projects: Option[]; chatProject: Option | null }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const isProjectChat = pathname === "/dashboard/chat" && search?.get("scope") === "project";
  const contextProjectId = isProjectChat ? chatProject?.id : activeProjectId;
  const canViewProjectWork = projects.some((item) => item.id === contextProjectId);
  const isProject = Boolean(contextProjectId && (projectNavigation.some((item) => pathname === item.href || pathname?.startsWith(`${item.href}/`)) || (pathname === "/dashboard/projects" && search?.get("project") === activeProjectId) || (pathname === "/dashboard/chat" && search?.get("scope") === "project")));
  const workspaceName = workspaces.find((item) => item.id === activeWorkspaceId)?.name;
  const projectName = isProjectChat ? chatProject?.name : projects.find((item) => item.id === activeProjectId)?.name;
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState("");
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const { setOpenMobile } = useSidebar();

  async function switchWorkspace(workspaceId: string) {
    if (!workspaceId || workspaceId === activeWorkspaceId || !mayChangeContext()) return;
    setSwitching(true); setSwitchError("");
    try {
      const response = await fetch("/api/v1/workspace/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId }) });
      if (!response.ok) throw new Error("Could not switch workspace. Try again.");
      announceContextChange();
      window.location.assign("/dashboard/workspace");
    } catch (error) { setSwitchError(error instanceof Error ? error.message : "Could not switch workspace."); setSwitching(false); }
  }
  async function switchProject(projectId: string) {
    if (!projectId || projectId === contextProjectId || !mayChangeContext()) return;
    setSwitching(true); setSwitchError("");
    try {
      const response = await fetch("/api/v1/projects/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId }) });
      if (!response.ok) throw new Error("Could not switch project. Try again.");
      announceContextChange();
      setOpenMobile(false);
      const preservedPaths = ["/dashboard/project", "/dashboard/project/github", "/dashboard/tasks", "/dashboard/documents", "/dashboard/decisions", "/dashboard/timeline"];
      const destination = pathname && preservedPaths.includes(pathname)
        ? pathname
        : pathname === "/dashboard/projects"
          ? `/dashboard/projects?project=${encodeURIComponent(projectId)}`
          : "/dashboard/project";
      window.location.assign(destination);
    } catch (error) { setSwitchError(error instanceof Error ? error.message : "Could not switch project."); setSwitching(false); }
  }
  const navItems = (items: typeof workspaceNavigation) => items.map((item) => {
    const active = !isProject && (pathname === item.href || (item.href !== "/dashboard/projects" && Boolean(pathname?.startsWith(`${item.href}/`))));
    return <SidebarMenuItem key={item.href}><SidebarMenuButton asChild tooltip={item.name} isActive={active}><Link href={item.href} aria-current={active ? "page" : undefined} onClick={() => setOpenMobile(false)}><item.icon className="size-4" /><span>{item.name}</span></Link></SidebarMenuButton></SidebarMenuItem>;
  });

  return <Sidebar>
    <SidebarHeader className="gap-2.5 px-3 pb-3 pt-3.5">
      <Link href="/dashboard" className="flex items-center gap-2 rounded-md px-1.5 py-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" onClick={() => setOpenMobile(false)} aria-label="Meldora home: all workspaces"><BrandLogo size="compact" markOnly /><span className="font-semibold text-foreground group-data-[collapsible=icon]:hidden">Meldora</span></Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><button type="button" aria-label={`Switch workspace${workspaceName ? `: ${workspaceName}` : ""}`} disabled={switching} className="flex w-full min-w-0 items-center gap-2 rounded-md border border-sidebar-border px-2 py-2 text-left hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"><span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-sm font-semibold text-primary">{workspaceName?.charAt(0).toUpperCase() || "W"}</span><span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden"><span className="block truncate text-sm font-medium">{workspaceName || "Choose a workspace"}</span><span className="block text-xs text-muted-foreground">Workspace</span></span><ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" /></button></DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64"><DropdownMenuLabel>Workspaces</DropdownMenuLabel>{workspaces.map((item) => <DropdownMenuItem key={item.id} disabled={switching} onSelect={() => void switchWorkspace(item.id)}><span className="min-w-0 flex-1 truncate">{item.name}</span>{item.id === activeWorkspaceId && <Check aria-label="Current workspace" className="size-4" />}</DropdownMenuItem>)}<DropdownMenuSeparator /><DropdownMenuItem onSelect={() => setCreateWorkspaceOpen(true)}><Plus /> Create workspace</DropdownMenuItem></DropdownMenuContent>
      </DropdownMenu>
      {switchError && <p role="alert" className="text-xs text-destructive">{switchError}</p>}
    </SidebarHeader>
    <SidebarContent>
      {pathname === "/dashboard" ? <>
        <SidebarGroup>
          <SidebarGroupLabel className="text-muted-foreground">Directory</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="All workspaces" isActive>
                  <Link href="/dashboard" aria-current="page" onClick={() => setOpenMobile(false)}>
                    <Layers className="size-4" />
                    <span>All workspaces</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Your invitations">
                  <Link href="/dashboard/invitations" onClick={() => setOpenMobile(false)}>
                    <Mail className="size-4" />
                    <span>Your invitations</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {workspaceName && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-muted-foreground">Active workspace</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip={`Open ${workspaceName}`}>
                    <Link href="/dashboard/workspace" onClick={() => setOpenMobile(false)}>
                      <Home className="size-4" />
                      <span>{workspaceName}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="Projects">
                    <Link href="/dashboard/projects" onClick={() => setOpenMobile(false)}>
                      <FolderKanban className="size-4" />
                      <span>Projects</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="Team">
                    <Link href="/dashboard/team" onClick={() => setOpenMobile(false)}>
                      <Users className="size-4" />
                      <span>Team</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </> : <>
        {isProject && <SidebarGroup>
          <SidebarGroupLabel className="text-muted-foreground">Selected project</SidebarGroupLabel>
          <SidebarGroupContent><SidebarMenu>
            <SidebarMenuItem>{projects.length > 0 && !isProjectChat ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" aria-label={`Switch project${projectName ? `: ${projectName}` : ""}`} disabled={switching} className="flex min-h-10 w-full min-w-0 items-center gap-2 rounded-md border border-sidebar-border px-2 py-1.5 text-left text-sm font-semibold hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-ring" title={projectName}>
                    <FolderKanban aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{projectName || "Project"}</span>
                    <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-60">
                  <DropdownMenuLabel>Projects</DropdownMenuLabel>
                  {projects.map((item) => (
                    <DropdownMenuItem key={item.id} disabled={switching} onSelect={() => void switchProject(item.id)}>
                      <span className="min-w-0 flex-1 truncate">{item.name}</span>
                      {item.id === activeProjectId && <Check aria-label="Current project" className="size-4" />}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard/projects" onClick={() => setOpenMobile(false)}>All projects</Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex min-h-10 min-w-0 items-center gap-2 px-2 text-sm font-semibold" title={projectName}><FolderKanban aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">{projectName || "Project"}</span></div>
            )}
              <SidebarMenuSub aria-label={`Project navigation: ${projectName || "Project"}`} className="ml-4">
                {canViewProjectWork && projectNavigation.map((item) => { const active = pathname === item.href || (item.href !== "/dashboard/project" && Boolean(pathname?.startsWith(`${item.href}/`))); return <SidebarMenuSubItem key={item.href}><SidebarMenuSubButton asChild isActive={active} className="h-9"><Link href={item.href} aria-current={active ? "page" : undefined} onClick={() => setOpenMobile(false)}><item.icon className="size-3.5" aria-hidden="true" /><span>{item.name}</span></Link></SidebarMenuSubButton></SidebarMenuSubItem>; })}
                <SidebarMenuSubItem><SidebarMenuSubButton asChild isActive={pathname === "/dashboard/chat" && search?.get("scope") === "project"} className="h-9"><Link href="/dashboard/chat?scope=project" aria-current={pathname === "/dashboard/chat" && search?.get("scope") === "project" ? "page" : undefined} onClick={() => setOpenMobile(false)}><MessageSquare className="size-3.5" aria-hidden="true" /><span>Chat</span></Link></SidebarMenuSubButton></SidebarMenuSubItem>
                {canViewProjectWork && <SidebarMenuSubItem><SidebarMenuSubButton asChild isActive={pathname === "/dashboard/projects" && search?.has("project")} className="h-9"><Link href={`/dashboard/projects?project=${encodeURIComponent(activeProjectId!)}`} aria-current={pathname === "/dashboard/projects" && search?.has("project") ? "page" : undefined} onClick={() => setOpenMobile(false)}><Users className="size-3.5" aria-hidden="true" /><span>Members &amp; roles</span></Link></SidebarMenuSubButton></SidebarMenuSubItem>}
              </SidebarMenuSub>
            </SidebarMenuItem>
          </SidebarMenu></SidebarGroupContent>
        </SidebarGroup>}
        {!isProject && <>
          <SidebarGroup><SidebarGroupLabel className="text-muted-foreground">Workspace</SidebarGroupLabel><SidebarGroupContent><SidebarMenu>{navItems(workspaceNavigation)}</SidebarMenu></SidebarGroupContent></SidebarGroup>
          <SidebarGroup><SidebarGroupLabel className="text-muted-foreground">Manage</SidebarGroupLabel><SidebarGroupContent><SidebarMenu>{navItems(workspaceManagement)}</SidebarMenu></SidebarGroupContent></SidebarGroup>
        </>}
      </>}
    </SidebarContent>
    <SidebarFooter className="pb-3"><SidebarMenu><SidebarMenuItem><SidebarMenuButton asChild tooltip="Public website"><Link href="/" onClick={() => setOpenMobile(false)}><Globe /><span>Public website</span></Link></SidebarMenuButton></SidebarMenuItem><SidebarMenuItem><SidebarMenuButton asChild tooltip="Account settings" isActive={pathname === "/dashboard/account"}><Link href="/dashboard/account" aria-current={pathname === "/dashboard/account" ? "page" : undefined} onClick={() => setOpenMobile(false)}><Settings /><span>Account settings</span></Link></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarFooter>
    <CreateWorkspaceDialog open={createWorkspaceOpen} onOpenChange={setCreateWorkspaceOpen} />
  </Sidebar>;
}
