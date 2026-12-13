import Link from "next/link";
import { PublicLayout } from "@/components/marketing/public-layout";
import { FaqList } from "@/components/marketing/faq-section";
import { faqGroups } from "@/lib/marketing-faq";
import { marketingMetadata } from "@/lib/marketing-metadata";

export const metadata = marketingMetadata("Frequently Asked Questions", "Find answers about Meldora workspaces, tasks, documents, decisions, the context timeline and GitHub integration.", "/faq");

export default function FaqPage() {
  return <PublicLayout>
    <section className="mx-auto max-w-6xl px-5 pb-12 pt-16 sm:px-6 sm:pt-24">
      <p className="text-sm font-medium text-primary">Help and answers</p>
      <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">Frequently asked questions</h1>
      <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">Find your way around Meldora and learn how your team’s work fits together.</p>
    </section>
    <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 pb-20 sm:px-6 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-16">
      <nav aria-label="FAQ topics" className="md:sticky md:top-8 md:self-start"><h2 className="text-sm font-semibold">Browse by topic</h2><ul className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-sm md:flex-col">{faqGroups.map((group) => <li key={group.id}><a href={`#${group.id}`} className="rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">{group.title}</a></li>)}</ul></nav>
      <div className="min-w-0 space-y-14">{faqGroups.map((group) => <section id={group.id} key={group.id} className="scroll-mt-8"><h2 className="mb-5 text-2xl font-semibold tracking-tight">{group.title}</h2><FaqList items={group.items} /></section>)}<div className="border-t border-border pt-8"><h2 className="text-xl font-semibold">Still have a question?</h2><p className="mt-3 text-sm leading-7 text-muted-foreground">We’re here to help. <Link href="/about#contact" className="text-primary underline underline-offset-4">Contact Meldora</Link>.</p></div></div>
    </div>
  </PublicLayout>;
}
