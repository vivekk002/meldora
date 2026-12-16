import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TrackedCtaLink } from "@/components/marketing/tracked-cta-link";

export function PageIntro({ label, title, description }: { label: string; title: string; description: string }) {
  return <section className="mx-auto max-w-6xl px-5 pb-14 pt-16 sm:px-6 sm:pb-20 sm:pt-24">
    <p className="text-sm font-medium text-primary">{label}</p>
    <h1 className="mt-4 max-w-4xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">{title}</h1>
    <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">{description}</p>
    <Button asChild size="lg" className="mt-8"><TrackedCtaLink href="/signup" location="page_intro">Get started <ArrowRight aria-hidden="true" className="size-4" /></TrackedCtaLink></Button>
  </section>;
}

export function ExploreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex items-center gap-2 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">{children}<ArrowRight aria-hidden="true" className="size-4" /></Link>;
}
