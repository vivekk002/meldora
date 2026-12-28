import Link from "next/link";
import { PublicLayout } from "@/components/marketing/public-layout";
import { formatResourceDate, resourceUrl, type Resource } from "@/lib/resources";
import { getSiteUrl } from "@/lib/seo";

export function ResourceArticle({ resource }: { resource: Resource }) {
  const site = getSiteUrl();
  const pageUrl = new URL(resourceUrl(resource), site).toString();
  const sectionLabel = resource.type === "guide" ? "Guides and templates" : "Blog";
  const sectionHref = resource.type === "guide" ? "/guides" : "/blog";
  const articleData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": resource.type === "blog" ? "BlogPosting" : "TechArticle",
    headline: resource.title,
    description: resource.description,
    author: { "@type": "Organization", name: "Meldora Team" },
    publisher: { "@type": "Organization", name: "Meldora", url: site.toString() },
    mainEntityOfPage: pageUrl,
    datePublished: resource.publishedAt,
    dateModified: resource.updatedAt ?? resource.publishedAt,
  }).replace(/</g, "\\u003c");
  const breadcrumbData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: new URL("/", site).toString() },
      { "@type": "ListItem", position: 2, name: sectionLabel, item: new URL(sectionHref, site).toString() },
      { "@type": "ListItem", position: 3, name: resource.title, item: pageUrl },
    ],
  }).replace(/</g, "\\u003c");

  return <PublicLayout><article className="mx-auto max-w-4xl px-5 pb-24 pt-16 sm:px-6 sm:pt-24">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleData }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbData }} />
    <Link href={sectionHref} className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">← {sectionLabel}</Link>
    <p className="mt-8 text-sm font-medium text-primary">{resource.type === "guide" ? "Meldora guide" : "Problem & solution"}</p>
    <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-[-0.045em] sm:text-5xl">{resource.title}</h1>
    <p className="mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">{resource.description}</p>
    <p className="mt-5 flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
      <span>By Meldora Team</span>
      <span aria-hidden="true">·</span>
      <span>Published <time dateTime={resource.publishedAt}>{formatResourceDate(resource.publishedAt)}</time></span>
      {resource.updatedAt && resource.updatedAt !== resource.publishedAt && (
        <>
          <span aria-hidden="true">·</span>
          <span>Updated <time dateTime={resource.updatedAt}>{formatResourceDate(resource.updatedAt)}</time></span>
        </>
      )}
    </p>
    <nav aria-label="On this page" className="mt-10 rounded-xl border border-border bg-card p-5 sm:p-6"><h2 className="text-sm font-semibold">On this page</h2><div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm">{resource.sections.map((section, index) => <a key={section.title} className="text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring" href={`#section-${index + 1}`}>{section.title}</a>)}</div></nav>
    {resource.sections.map((section, index) => <section key={section.title} id={`section-${index + 1}`} className="scroll-mt-24 pt-14"><h2 className="text-3xl font-semibold tracking-tight">{section.title}</h2>{section.paragraphs.map((paragraph) => <p key={paragraph} className="mt-5 max-w-3xl leading-8 text-muted-foreground">{paragraph}</p>)}</section>)}
    <aside className="mt-16 border-t border-border pt-8"><h2 className="text-xl font-semibold">Continue exploring</h2><ul className="mt-4 space-y-3">{resource.related.map((link) => <li key={link.href}><Link href={link.href} className="text-sm font-medium text-primary underline-offset-4 hover:underline">{link.label}</Link></li>)}</ul></aside>
  </article></PublicLayout>;
}
