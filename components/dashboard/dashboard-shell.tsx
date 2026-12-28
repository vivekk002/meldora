"use client";

import { trackProjectAccess } from "@/lib/analytics";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { ReactNode, useEffect } from "react";
import { Globe, LogOut, UserRound } from "lucide-react";
import Link from "./intent-link";
import { usePathname, useSearchParams } from "next/navigation";
import { ProjectSearch } from "@/components/dashboard/project-search";
import { Notifications } from "@/components/dashboard/notifications";
import { ContextGuard } from "@/components/dashboard/context-guard";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useClerk, useUser } from "@clerk/nextjs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface DashboardShellProps {
  userId: string;
  children: ReactNode;
  username: string;
  role?: string;
  activeWorkspaceId?: string;
  workspaces: { id: string; name: string }[];
  activeProjectId?: string;
  projects: { id: string; name: string }[];
  chatProject: { id: string; name: string } | null;
  chatProjects: { id: string; name: string }[];
}

export function DashboardShell({ userId, children, username, role, activeWorkspaceId, workspaces, activeProjectId, projects, chatProject, chatProjects }: DashboardShellProps) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const pathname = usePathname();
  const search = useSearchParams();
  const isProjectChat = pathname === "/dashboard/chat" && search?.get("scope") === "project";
  const requestedChatProject = search?.get("project");
  const displayedChatProject = requestedChatProject ? chatProjects.find((item) => item.id === requestedChatProject) : chatProject;
  const contextProjectId = isProjectChat ? displayedChatProject?.id : activeProjectId;
  const projectContext = Boolean(contextProjectId && (["/dashboard/project", "/dashboard/tasks", "/dashboard/documents", "/dashboard/decisions", "/dashboard/timeline"].some((path) => pathname === path || pathname?.startsWith(`${path}/`)) || (pathname === "/dashboard/projects" && search?.get("project") === activeProjectId) || (pathname === "/dashboard/chat" && search?.get("scope") === "project")));
  const workspaceName = workspaces.find((item) => item.id === activeWorkspaceId)?.name;
  const projectName = isProjectChat ? displayedChatProject?.name : projects.find((item) => item.id === activeProjectId)?.name;
  const canViewProjectWork = projects.some((item) => item.id === contextProjectId);
  useEffect(() => {
    if (activeWorkspaceId && contextProjectId && projectContext) trackProjectAccess(userId, activeWorkspaceId);
  }, [userId, activeWorkspaceId, contextProjectId, projectContext]);
  const isDirectory = pathname === "/dashboard";
  const isAccountRoute = pathname === "/dashboard/account";
  const isInvitationsRoute = pathname === "/dashboard/invitations";
  const hideProjectSearch = isDirectory || isAccountRoute || isInvitationsRoute;
  const displayName = user?.fullName || username || user?.primaryEmailAddress?.emailAddress || "Account";
  useEffect(() => {
    try { sessionStorage.setItem("meldora:signed-in", "1"); } catch { /* Ignore storage restrictions. */ }
  }, []);
  return (
    <SidebarProvider>
      <ContextGuard workspaceId={activeWorkspaceId} projectId={contextProjectId} permission={isProjectChat ? "view_chat" : "view_work"} />
      <div className="flex min-h-svh w-full min-w-0">
        <AppSidebar activeWorkspaceId={activeWorkspaceId} workspaces={workspaces} activeProjectId={activeProjectId} projects={projects} chatProject={displayedChatProject ?? null} />

        <div className="flex min-w-0 flex-1 flex-col">
          <a href="#dashboard-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:p-3 focus:ring-2 focus:ring-ring">Skip to content</a>
          <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur-sm sm:h-15 sm:gap-4 sm:px-6">
            <SidebarTrigger className="size-9 shrink-0" />
            <nav aria-label="Current location" className="hidden min-w-0 shrink items-center gap-2 text-sm text-muted-foreground lg:flex">
              {isDirectory ? (
                <span className="font-medium text-foreground">Workspaces</span>
              ) : isAccountRoute || isInvitationsRoute ? (
                <>
                  <Link href="/dashboard" className="hover:text-foreground">Workspaces</Link>
                  <span aria-hidden="true">/</span>
                  <span className="font-medium text-foreground">{isAccountRoute ? "Account settings" : "Your invitations"}</span>
                </>
              ) : workspaceName ? (
                <>
                  <Link href="/dashboard/workspace" className="max-w-36 truncate hover:text-foreground">{workspaceName}</Link>
                  {projectContext && projectName && (
                    <>
                      <span aria-hidden="true">/</span>
                      {canViewProjectWork ? (
                        <Link href="/dashboard/project" className="max-w-44 truncate font-medium text-foreground hover:text-primary">{projectName}</Link>
                      ) : (
                        <span className="max-w-44 truncate font-medium text-foreground">{projectName}</span>
                      )}
                    </>
                  )}
                </>
              ) : null}
            </nav>

            <div className={`flex min-w-0 flex-1 items-center gap-2 sm:gap-4 ${hideProjectSearch ? "justify-end" : "justify-between"}`}>
              {!hideProjectSearch && (
                <ProjectSearch key={`${activeWorkspaceId ?? ""}:${activeProjectId ?? ""}`} workspaceId={activeWorkspaceId} projectId={activeProjectId} projectName={canViewProjectWork ? projectName : undefined} />
              )}

              <div className="flex shrink-0 items-center gap-1 sm:gap-3">
                <Notifications />

                <div className="flex items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" aria-label="Open account menu" className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                        <Avatar className="size-9">
                          <AvatarImage src={user?.hasImage ? user.imageUrl : undefined} alt="" />
                          <AvatarFallback>{displayName.charAt(0).toUpperCase()}</AvatarFallback>
                        </Avatar>
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuLabel className="font-normal">
                        <span className="block truncate font-medium">{displayName}</span>
                        {user?.primaryEmailAddress?.emailAddress && <span className="block truncate text-xs text-muted-foreground">{user.primaryEmailAddress.emailAddress}</span>}
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link href="/dashboard/account"><UserRound /> Manage account</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/"><Globe /> Public website</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => { try { sessionStorage.removeItem("meldora:signed-in"); } catch { /* Ignore */ } void signOut({ redirectUrl: "/login" }); }}>
                        <LogOut /> Sign out
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <div className="hidden md:block text-sm">
                    <div className="font-medium text-foreground">
                      {username.split(" ")[0]}
                    </div>
                    {role && (
                      <div className="text-xs text-muted-foreground capitalize">
                        {role.toLowerCase()}
                      </div>
                    )}
                  </div>
                </div>
                <ThemeToggle />
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main id="dashboard-content" tabIndex={-1} className={`min-w-0 flex-1 px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none sm:px-6 sm:py-6 lg:px-8 ${pathname === "/dashboard/project" && activeProjectId ? "bg-muted/20 dark:bg-[#111b18]" : "bg-muted/20"}`}>
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
