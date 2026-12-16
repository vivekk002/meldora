import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicLayout } from "@/components/marketing/public-layout";

type ListingItem = { href: string; title: string; description: string };
type ListingSection = { title: string; description?: string; items: ListingItem[] };

export function CategoryListing({ label, title, description, sections }: {
  label: string;
  title: string;
  description: string;
  sections: ListingSection[];
}) {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24">
        <p className="text-sm font-medium text-primary">{label}</p>
        <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">{description}</p>
        {sections.map((section) => (
          <section key={section.title} className="mt-14">
            <h2 className="text-2xl font-semibold tracking-tight">{section.title}</h2>
            {section.description && <p className="mt-2 max-w-2xl leading-7 text-muted-foreground">{section.description}</p>}
            <ul className="mt-6 grid gap-x-10 md:grid-cols-2">
              {section.items.map((item) => (
                <li key={item.href} className="border-t border-border">
                  <Link href={item.href} className="group flex h-full items-start justify-between gap-4 rounded-sm py-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                    <span className="min-w-0"><span className="font-semibold group-hover:text-primary">{item.title}</span><span className="mt-2 block text-sm leading-6 text-muted-foreground">{item.description}</span></span>
                    <ArrowUpRight className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </PublicLayout>
  );
}
