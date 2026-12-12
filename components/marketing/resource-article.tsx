import Link from "next/link";
import { PublicLayout } from "@/components/marketing/public-layout";
import type { Resource } from "@/lib/resources";

export function ResourceArticle({ resource }: { resource: Resource }) {
  return <PublicLayout><article className="mx-auto max-w-4xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
    <Link href="/resources" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Resources</Link>
    <p className="mt-8 text-sm font-medium text-primary">{resource.type === "guide" ? "Meldora guide" : "Article"}</p>
    <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">{resource.title}</h1>
    <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">{resource.description}</p>
    <nav aria-label="On this page" className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-y border-border py-5 text-sm">{resource.sections.map((section, index) => <a key={section.title} className="text-primary underline-offset-4 hover:underline" href={`#section-${index + 1}`}>{section.title}</a>)}</nav>
    {resource.sections.map((section, index) => <section key={section.title} id={`section-${index + 1}`} className="scroll-mt-6 pt-14"><h2 className="text-3xl font-semibold tracking-tight">{section.title}</h2>{section.paragraphs.map((paragraph) => <p key={paragraph} className="mt-5 leading-8 text-muted-foreground">{paragraph}</p>)}</section>)}
    <aside className="mt-16 border-t border-border pt-8"><h2 className="text-xl font-semibold">Continue exploring</h2><ul className="mt-4 space-y-3">{resource.related.map((link) => <li key={link.href}><Link href={link.href} className="text-sm font-medium text-primary underline-offset-4 hover:underline">{link.label}</Link></li>)}</ul></aside>
  </article></PublicLayout>;
}
