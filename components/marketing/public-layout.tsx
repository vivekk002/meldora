import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";

export function PublicLayout({ children, signedIn }: { children: React.ReactNode; signedIn?: boolean }) {
  return <div className="flex min-h-svh flex-col bg-background"><SiteHeader signedIn={signedIn} /><main className="flex-1">{children}</main><SiteFooter /></div>;
}
