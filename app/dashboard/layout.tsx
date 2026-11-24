import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

interface DashboardLayoutProps {
  children: ReactNode;
}

export default async function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  // Check authentication
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="relative">
      <DashboardShell username={session.user.name || ""} role={session.user.role}>
        {children}
      </DashboardShell>
    </div>
  );
}
