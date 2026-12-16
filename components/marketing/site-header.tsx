import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { TrackedCtaLink } from "@/components/marketing/tracked-cta-link";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex min-h-18 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label="Meldora home" className="shrink-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
          <span className="block sm:hidden"><BrandLogo markOnly size="compact" /></span>
          <span className="hidden sm:block"><BrandLogo size="compact" /></span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-1 sm:gap-2">
          <div className="hidden items-center gap-5 pr-3 text-sm text-muted-foreground lg:flex">
            <Link href="/features/decision-log" className="hover:text-foreground">Decision log</Link>
            <Link href="/features/context-timeline" className="hover:text-foreground">Timeline</Link>
            <Link href="/features/tasks" className="hover:text-foreground">Tasks</Link>
            <Link href="/features/documents" className="hover:text-foreground">Documents</Link>
            <Link href="/integrations/github" className="hover:text-foreground">GitHub</Link>
            <Link href="/guides/architecture-decision-record-template" className="hover:text-foreground">ADR guide</Link>
            <Link href="/resources" className="hover:text-foreground">Resources</Link>
          </div>
          <details className="relative lg:hidden">
            <summary className="flex h-9 cursor-pointer list-none items-center rounded-md px-2 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Explore</summary>
            <div className="absolute right-0 top-full z-50 mt-2 flex max-h-[min(24rem,70vh)] w-52 flex-col overflow-y-auto rounded-md border border-border bg-popover p-2 text-sm text-popover-foreground shadow-md">
              <Link className="rounded-sm px-3 py-2 hover:bg-accent" href="/features">Features</Link>
              <Link className="rounded-sm px-3 py-2 hover:bg-accent" href="/guides">Guides and templates</Link>
              <Link className="rounded-sm px-3 py-2 hover:bg-accent" href="/blog">Blog</Link>
              <Link className="rounded-sm px-3 py-2 hover:bg-accent" href="/explore">Solutions and integrations</Link>
              <Link className="rounded-sm px-3 py-2 hover:bg-accent" href="/resources">All resources</Link>
              <Link className="rounded-sm px-3 py-2 hover:bg-accent" href="/faq">Frequently asked questions</Link>
              <Link className="rounded-sm px-3 py-2 hover:bg-accent min-[400px]:hidden" href="/login">Sign in</Link>
            </div>
          </details>
          <ThemeToggle />
          <Button asChild variant="ghost" size="sm" className="hidden min-[400px]:inline-flex"><Link href="/login">Sign in</Link></Button>
          <Button asChild size="sm"><TrackedCtaLink href="/signup" location="site_header">Get started</TrackedCtaLink></Button>
        </nav>
      </div>
    </header>
  );
}
