import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TrackedCtaLink } from "@/components/marketing/tracked-cta-link";

export function PageIntro({ label, title, description }: { label: string; title: string; description: string }) {
  return <section className="relative overflow-hidden border-b border-border bg-accent/35">
    <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-16 sm:px-6 sm:pb-24 sm:pt-24">
      <p className="flex items-center gap-2 text-sm font-medium text-primary"><span aria-hidden="true" className="size-2 rounded-full bg-primary" />{label}</p>
      <h1 className="mt-6 max-w-4xl text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.045em] sm:text-5xl lg:text-6xl">{title}</h1>
      <p className="mt-6 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">{description}</p>
      <div className="mt-8 flex flex-wrap items-center gap-5"><Button asChild size="lg"><TrackedCtaLink href="/signup" location="page_intro">Get started <ArrowRight aria-hidden="true" className="size-4" /></TrackedCtaLink></Button><Link href="/features" className="inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">Explore all features</Link></div>
    </div>
  </section>;
}

export function ExploreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex items-center gap-2 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">{children}<ArrowRight aria-hidden="true" className="size-4" /></Link>;
}
