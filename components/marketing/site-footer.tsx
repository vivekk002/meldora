import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";

const groups = [
  {
    title: "Product",
    links: [
      { href: "/features", label: "Features" },
      { href: "/explore", label: "Solutions and integrations" },
    ],
  },
  {
    title: "Learn",
    links: [
      { href: "/guides", label: "Guides" },
      { href: "/templates/decision-log", label: "Decision log template" },
      { href: "/blog", label: "Blog" },
      { href: "/resources", label: "All resources" },
      { href: "/faq", label: "Frequently asked questions" },
    ],
  },
  {
    title: "Meldora",
    links: [
      { href: "/", label: "Home" },
      { href: "/about", label: "About Meldora" },
      { href: "/about#contact", label: "Contact support" },
      { href: "/login", label: "Sign in" },
      { href: "/signup", label: "Get started" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-12 sm:px-6 sm:pt-16">
        <div className="max-w-sm">
          <Link href="/" aria-label="Meldora home" className="inline-block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
            <BrandLogo size="compact" />
          </Link>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">A shared workspace for software teams to connect their work and decisions.</p>
        </div>
        <nav aria-label="Footer navigation" className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 border-t border-border pt-8 sm:gap-x-10 lg:grid-cols-3 lg:gap-x-12">
          {groups.map((group) => (
            <div key={group.title} className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">{group.title}</h2>
              <ul className="mt-3 space-y-1">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="inline-block rounded-sm py-1 text-sm leading-6 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} Meldora. Built for connected engineering teams.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/privacy" className="rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">Privacy policy</Link>
            <Link href="/terms" className="rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">Terms of service</Link>
            <Link href="/security" className="rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">Security</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
