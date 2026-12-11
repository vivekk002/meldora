"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Home,
  FileText,
  CheckSquare,
  MessageSquare,
  Users,
  Settings,
  LogOut,
  Mail,
  BookOpenCheck,
  Github,
  History,
} from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { useClerk } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { useState } from "react";

const navigation = [
  {
    name: "Workspace",
    href: "/dashboard/workspace",
    icon: Home,
    id: "workspace",
  },
  {
    name: "Documents",
    href: "/dashboard/documents",
    icon: FileText,
    id: "documents",
  },
  { name: "Tasks", href: "/dashboard/tasks", icon: CheckSquare, id: "tasks" },
  { name: "Decisions", href: "/dashboard/decisions", icon: BookOpenCheck, id: "decisions" },
  { name: "Timeline", href: "/dashboard/timeline", icon: History, id: "timeline" },
  { name: "GitHub", href: "/dashboard/github", icon: Github, id: "github" },
  { name: "Chat", href: "/dashboard/chat", icon: MessageSquare, id: "chat" },
  { name: "Team", href: "/dashboard/team", icon: Users, id: "team" },
  { name: "Invitations", href: "/dashboard/invitations", icon: Mail, id: "invitations" },
];

export function AppSidebar({ activeWorkspaceId, workspaces }: { activeWorkspaceId?: string; workspaces: { id: string; name: string }[] }) {
  const pathname = usePathname();
  const { signOut } = useClerk();
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState("");
  const { setOpenMobile } = useSidebar();

  async function switchWorkspace(workspaceId: string) {
    if (!workspaceId || workspaceId === activeWorkspaceId) return;
    setSwitching(true); setSwitchError("");
    try {
      const response = await fetch("/api/v1/workspace/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId }) });
      if (!response.ok) throw new Error("Unable to switch workspace. Please try again.");
      window.location.assign("/dashboard/workspace");
    } catch (error) { setSwitchError(error instanceof Error ? error.message : "Unable to switch workspace."); setSwitching(false); }
  }

  return (
    <Sidebar>
      <SidebarHeader>
        <Link
          href="/dashboard"
          className="flex items-center gap-3 px-4 py-4 pr-14"
          onClick={() => setOpenMobile(false)}
          aria-label="Meldora dashboard"
        >
          <BrandLogo size="compact" markOnly />
          <span className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="font-semibold text-lg text-foreground">
              Meldora
            </span>
            <span className="text-xs text-muted-foreground">Team workspace</span>
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {workspaces.length > 0 && <div className="px-3 py-2 group-data-[collapsible=icon]:hidden">
          <label htmlFor="active-workspace" className="text-xs font-medium text-muted-foreground">Workspace</label>
          <select id="active-workspace" aria-label="Active workspace" value={activeWorkspaceId ?? ""} disabled={switching} onChange={(event) => void switchWorkspace(event.target.value)} className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm text-foreground">
            {workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
          </select>
          {switchError && <p role="alert" className="mt-1 text-xs text-destructive">{switchError}</p>}
        </div>}
        <SidebarGroup>
          <SidebarGroupLabel className="font-medium text-muted-foreground">Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigation.map((item) => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    asChild
                    className="relative before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-transparent before:content-[''] data-[active=true]:bg-transparent data-[active=true]:text-foreground data-[active=true]:before:bg-primary"
                    isActive={
                      Boolean(
                        pathname &&
                          (pathname === item.href ||
                            pathname.startsWith(`${item.href}/`)),
                      )
                    }
                  >
                    <Link
                      href={item.href}
                      className="group"
                      onClick={() => setOpenMobile(false)}
                    >
                      <item.icon className="h-4 w-4 text-muted-foreground group-data-[active=true]:text-primary" strokeWidth={1.7} />
                      <span>{item.name}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link
                href="/dashboard/account"
                onClick={() => setOpenMobile(false)}
                className="hover:bg-primary/10 hover:text-primary transition-colors"
              >
                <Settings className="h-4 w-4" />
                <span>Account settings</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => signOut({ redirectUrl: "/login" })}
              className="hover:bg-destructive/10 hover:text-destructive transition-colors"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
