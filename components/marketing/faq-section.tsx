import Link from "next/link";
import { Plus } from "lucide-react";
import type { FaqItem } from "@/lib/marketing-faq";

export function FaqList({ items }: { items: FaqItem[] }) {
  return <div className="divide-y divide-border border-y border-border">
    {items.map(({ question, answer }) => <details key={question} className="group">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-6 rounded-sm py-5 text-left font-medium marker:content-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span>{question}</span><Plus aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary transition-transform group-open:rotate-45 motion-reduce:transition-none" />
      </summary>
      <p className="max-w-2xl pb-6 pr-8 text-sm leading-7 text-muted-foreground">{answer}</p>
    </details>)}
  </div>;
}

export function FaqSection({ items, title = "Frequently asked questions" }: { items: FaqItem[]; title?: string }) {
  return <section className="border-t border-border"><div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:gap-16 md:py-20">
    <div><h2 className="text-3xl font-semibold tracking-tight">{title}</h2><p className="mt-4 max-w-xs text-sm leading-7 text-muted-foreground">Looking for something else? Visit the <Link href="/faq" className="text-primary underline underline-offset-4">full FAQ</Link> or <Link href="/about#contact" className="text-primary underline underline-offset-4">contact us</Link>.</p></div>
    <FaqList items={items} />
  </div></section>;
}
