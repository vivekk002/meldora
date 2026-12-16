"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { TrackedCtaLink } from "@/components/marketing/tracked-cta-link";
import { cn } from "@/lib/utils";

const desktopLinks = [
  { href: "/features/decision-log", label: "Decision log" },
  { href: "/features/context-timeline", label: "Timeline" },
  { href: "/features/tasks", label: "Tasks" },
  { href: "/features/documents", label: "Documents" },
  { href: "/integrations/github", label: "GitHub" },
  { href: "/guides/architecture-decision-record-template", label: "ADR guide" },
  { href: "/resources", label: "Resources" },
];

const mobileExploreLinks = [
  { href: "/features", label: "Features", matchPrefix: true },
  { href: "/guides", label: "Guides and templates", matchPrefix: true },
  { href: "/templates/decision-log", label: "Decision log template", matchPrefix: false },
  { href: "/blog", label: "Blog", matchPrefix: true },
  { href: "/explore", label: "Solutions and integrations", matchPrefix: false },
  { href: "/resources", label: "All resources", matchPrefix: false },
  { href: "/faq", label: "Frequently asked questions", matchPrefix: false },
];

function isNavMatch(pathname: string | null, href: string, matchPrefix = false) {
  if (!pathname) return false;
  if (pathname === href) return true;
  return matchPrefix && pathname.startsWith(`${href}/`);
}

function subscribeSignedIn(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getClientSignedIn() {
  try {
    return sessionStorage.getItem("meldora:signed-in") === "1";
  } catch {
    return false;
  }
}

function getServerSignedIn() {
  return false;
}

export function SiteHeader({ signedIn }: { signedIn?: boolean }) {
  const pathname = usePathname();
  const exploreRef = useRef<HTMLDetailsElement>(null);
  const storedSignedIn = useSyncExternalStore(
    subscribeSignedIn,
    getClientSignedIn,
    getServerSignedIn
  );
  const isSignedIn = signedIn ?? storedSignedIn;

  useEffect(() => {
    try {
      if (signedIn === true) {
        sessionStorage.setItem("meldora:signed-in", "1");
      } else if (signedIn === false) {
        sessionStorage.removeItem("meldora:signed-in");
      }
    } catch {
      // Ignore storage access restrictions.
    }
  }, [signedIn]);

  const mobileMenuActive = mobileExploreLinks.some((item) =>
    isNavMatch(pathname, item.href, item.matchPrefix),
  );

  function closeExplore() {
    if (exploreRef.current) exploreRef.current.open = false;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex min-h-18 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          aria-label="Meldora home"
          aria-current={pathname === "/" ? "page" : undefined}
          className="shrink-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <span className="block sm:hidden"><BrandLogo markOnly size="compact" /></span>
          <span className="hidden sm:block"><BrandLogo size="compact" /></span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-1 sm:gap-2">
          <div className="hidden items-center gap-5 pr-3 text-sm lg:flex">
            {desktopLinks.map((item) => {
              const active = isNavMatch(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative rounded-sm py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
                    active
                      ? "font-semibold text-primary after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
          <details ref={exploreRef} className="relative lg:hidden">
            <summary
              className={cn(
                "flex h-9 cursor-pointer list-none items-center rounded-md px-2 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                mobileMenuActive && "bg-primary/10 text-primary",
              )}
            >
              Explore
            </summary>
            <div className="absolute right-0 top-full z-50 mt-2 flex max-h-[min(24rem,70vh)] w-56 flex-col gap-0.5 overflow-y-auto rounded-md border border-border bg-popover p-2 text-sm text-popover-foreground shadow-md">
              {mobileExploreLinks.map((item) => {
                const active = isNavMatch(pathname, item.href, item.matchPrefix);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeExplore}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "rounded-sm px-3 py-2 transition-colors",
                      active ? "bg-primary/10 font-medium text-primary" : "hover:bg-accent",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
              {!isSignedIn && (
                <Link className="rounded-sm px-3 py-2 hover:bg-accent min-[400px]:hidden" href="/login" onClick={closeExplore}>
                  Sign in
                </Link>
              )}
            </div>
          </details>
          <ThemeToggle />
          {isSignedIn ? (
            <Button asChild size="sm">
              <Link href="/dashboard">Open dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden min-[400px]:inline-flex">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <TrackedCtaLink href="/signup" location="site_header">Get started</TrackedCtaLink>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
