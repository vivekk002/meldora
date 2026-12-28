import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicLayout } from "@/components/marketing/public-layout";
import { formatResourceDate } from "@/lib/resources";

type ListingItem = { href: string; title: string; description: string; meta?: string; publishedAt?: string };
type ListingSection = { title: string; description?: string; items: ListingItem[] };

export function CategoryListing({ label, title, description, sections, after }: {
  label: string;
  title: string;
  description: string;
  sections: ListingSection[];
  after?: ReactNode;
}) {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
        <p className="flex items-center gap-2 text-sm font-medium text-primary"><span aria-hidden="true" className="size-2 rounded-full bg-primary" />{label}</p>
        <h1 className="mt-6 max-w-4xl text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.045em] sm:text-5xl lg:text-6xl">{title}</h1>
        <p className="mt-6 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">{description}</p>
        {sections.map((section) => (
          <section key={section.title} className="mt-14">
            <h2 className="text-2xl font-semibold tracking-tight">{section.title}</h2>
            {section.description && <p className="mt-2 max-w-2xl leading-7 text-muted-foreground">{section.description}</p>}
            <ul className="mt-6 grid gap-x-10 border-b border-border md:grid-cols-2">
              {section.items.map((item) => (
                <li key={item.href} className="border-t border-border">
                  <Link href={item.href} className="group flex h-full min-h-32 items-start justify-between gap-4 rounded-sm py-7 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                    <span className="min-w-0">
                      {(item.meta || item.publishedAt) && (
                        <span className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-muted-foreground">
                          {item.meta && <span className="text-primary">{item.meta}</span>}
                          {item.meta && item.publishedAt && <span aria-hidden="true">·</span>}
                          {item.publishedAt && <time dateTime={item.publishedAt}>{formatResourceDate(item.publishedAt)}</time>}
                        </span>
                      )}
                      <span className="block text-lg font-semibold tracking-tight group-hover:text-primary">{item.title}</span>
                      <span className="mt-2 block max-w-md text-sm leading-6 text-muted-foreground">{item.description}</span>
                    </span>
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-primary"><ArrowUpRight className="size-4" aria-hidden="true" /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {after}
      </div>
    </PublicLayout>
  );
}
