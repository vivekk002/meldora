import { ThemeToggle } from "@/components/ui/theme-toggle";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ClerkProvider } from "@clerk/nextjs";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider><div className="min-h-svh bg-background">
      <header className="flex h-20 items-center justify-between border-b border-border px-5 sm:px-8">
        <Link href="/" className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring" aria-label="Meldora home"><BrandLogo size="default" /></Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto grid max-w-7xl lg:min-h-[calc(100svh-5rem)] lg:grid-cols-2">
        <aside className="hidden flex-col justify-between border-r border-border bg-accent/40 p-12 lg:flex xl:p-16">
          <div><p className="text-sm font-medium text-primary">A workspace for engineering context</p><p className="mt-8 max-w-lg text-balance text-5xl font-semibold leading-[1.06] tracking-[-0.045em]">Keep the reasoning behind the work within reach.</p><p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">Bring decisions, tasks and documents together so your team can understand the work and what comes next.</p></div>
          <p className="text-sm text-muted-foreground">Meldora · Made for connected teams.</p>
        </aside>
        <div className="flex min-w-0 items-center justify-center px-4 py-8 sm:px-8">{children}</div>
      </main>
    </div></ClerkProvider>
  );
}
