import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";

export function PublicLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-svh flex-col bg-background"><SiteHeader /><main className="flex-1">{children}</main><SiteFooter /></div>;
}
