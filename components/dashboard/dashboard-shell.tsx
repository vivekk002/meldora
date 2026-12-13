"use client";

import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { ReactNode } from "react";
import { Search, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Notifications } from "@/components/dashboard/notifications";
import { ContextGuard } from "@/components/dashboard/context-guard";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useClerk, useUser } from "@clerk/nextjs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface DashboardShellProps {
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

export function DashboardShell({ children, username, role, activeWorkspaceId, workspaces, activeProjectId, projects, chatProject, chatProjects }: DashboardShellProps) {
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
  const displayName = user?.fullName || username || user?.primaryEmailAddress?.emailAddress || "Account";
  return (
    <SidebarProvider>
      <ContextGuard workspaceId={activeWorkspaceId} projectId={contextProjectId} permission={isProjectChat ? "view_chat" : "view_work"} />
      <div className="flex min-h-svh w-full min-w-0">
        <AppSidebar activeWorkspaceId={activeWorkspaceId} workspaces={workspaces} activeProjectId={activeProjectId} projects={projects} chatProject={displayedChatProject ?? null} />

        <div className="flex min-w-0 flex-1 flex-col">
          <a href="#dashboard-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:p-3 focus:ring-2 focus:ring-ring">Skip to content</a>
          <header className="sticky top-0 z-10 flex h-14 items-center gap-1 border-b bg-background px-3 sm:h-16 sm:gap-4 sm:px-6">
            <SidebarTrigger className="size-10 shrink-0" />
            {workspaceName && <nav aria-label="Current location" className="hidden min-w-0 shrink items-center gap-2 text-sm text-muted-foreground lg:flex"><Link href="/dashboard/workspace" className="max-w-32 truncate hover:text-foreground">{workspaceName}</Link>{projectContext && projectName && <><span aria-hidden="true">/</span>{canViewProjectWork ? <Link href="/dashboard/project" className="max-w-36 truncate font-medium text-foreground hover:text-primary">{projectName}</Link> : <span className="max-w-36 truncate font-medium text-foreground">{projectName}</span>}</>}</nav>}

            <div className="flex min-w-0 flex-1 items-center justify-between gap-1 sm:gap-6">
              <form
                action="/dashboard/search"
                method="get"
                className="min-w-0 w-full max-w-sm"
              >
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    name="q"
                    placeholder="Search"
                    aria-label="Search documents and tasks"
                    minLength={2}
                    maxLength={100}
                    enterKeyHint="search"
                    className="pl-10"
                  />
                </div>
              </form>

              <div className="flex shrink-0 items-center gap-0 sm:gap-4">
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
                      <DropdownMenuItem onSelect={() => void signOut({ redirectUrl: "/login" })}>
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
          <main id="dashboard-content" tabIndex={-1} className="min-w-0 flex-1 bg-muted/30 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] outline-none sm:p-6">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
