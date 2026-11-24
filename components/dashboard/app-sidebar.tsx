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
} from "@/components/ui/sidebar";
import {
  Home,
  FileText,
  CheckSquare,
  MessageSquare,
  Users,
  Settings,
  LogOut,
} from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { signOut } from "next-auth/react";
import { usePathname } from "next/navigation";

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
  { name: "Chat", href: "/dashboard/chat", icon: MessageSquare, id: "chat" },
  { name: "Team", href: "/dashboard/team", icon: Users, id: "team" },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar>
      <SidebarHeader>
        <Link
          href="/dashboard"
          className="flex items-center gap-3 px-4 py-3"
          aria-label="Meldora dashboard"
        >
          <BrandLogo size="compact" markOnly />
          <span className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="font-semibold text-lg text-foreground">
              Meldora
            </span>
            <span className="text-xs text-muted-foreground">
              Shared workspace
            </span>
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-primary/70 font-semibold">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigation.map((item) => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    asChild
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
                      className="group transition-colors"
                    >
                      <item.icon className="h-4 w-4 group-hover:scale-110 transition-transform" />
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
                href="/dashboard/settings"
                className="hover:bg-primary/10 hover:text-primary transition-colors"
              >
                <Settings className="h-4 w-4" />
                <span>Settings</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => signOut({ callbackUrl: "/login" })}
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
