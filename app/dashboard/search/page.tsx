import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject } from "@/lib/active-project";
import { searchHref, searchProjectWork } from "@/lib/project-search";
import { linkedPulls } from "@/lib/github/linked-pulls";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { WorkPage, WorkPageHeader } from "@/components/dashboard/work-page";

type Params = { q?: string; scope?: string; page?: string };
const pageSize = 20;

export default async function SearchPage({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { q, scope, page: rawPage } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const page = typeof rawPage === "string" && /^\d{1,5}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const userId = session.user.id;
  const membership = await getActiveWorkspace(userId);
  if (!membership) return <WorkPage><h1>Search</h1><Link className="underline" href="/dashboard">Join or create a workspace to search</Link></WorkPage>;
  const { workspaceId, workspace } = membership;
  const project = await getActiveProject(userId, workspaceId);
  const all = scope === "workspace" || !project;
  const context = { workspaceId, userId, projectId: all ? null : project.id };
  const valid = query.length >= 2 && query.length <= 100;
  const [hits, github] = valid ? await Promise.all([
    searchProjectWork({ ...context, query, skip: (page - 1) * pageSize, take: pageSize + 1 }),
    linkedPulls(context, undefined, query),
  ]) : [[], { pulls: [], unavailable: false }];
  const pulls = github.pulls.slice((page - 1) * pageSize, page * pageSize);
  const hasMore = hits.length > pageSize || github.pulls.length > page * pageSize;
  function href(next: number) {
    return `/dashboard/search?${new URLSearchParams({ q: query, page: String(next), scope: all ? "workspace" : "project" })}`;
  }

  return <WorkPage>
    <WorkPageHeader title="Search" context={workspace.name}
      description="Search decisions and alternatives, tasks, document text, messages and linked pull requests. Uploaded files are excluded." />
    <form action="/dashboard/search" className="flex flex-wrap gap-2">
      <Input type="search" name="q" aria-label="Search work" key={query} defaultValue={query} className="min-w-0 flex-[1_1_15rem]" minLength={2} maxLength={100} required placeholder="Search for a phrase or PR number" />
      <select name="scope" key={all ? "all" : project?.id} aria-label="Search scope" defaultValue={all ? "workspace" : "project"} className="h-9 max-w-full rounded-md border bg-background px-3 text-sm">
        {project && <option value="project">{project.name}</option>}
        <option value="workspace">All accessible projects</option>
      </select>
      <Button>Search</Button>
    </form>
    {!valid ? <p className="text-sm text-muted-foreground">Enter 2 to 100 characters.</p> : <>
      <h2 className="break-words text-lg font-medium">Results for “{query}”</h2>
      {github.unavailable && <p role="alert" className="text-sm">Some GitHub results could not be verified.</p>}
      {!hits.length && !pulls.length && <p className="text-sm text-muted-foreground">No matches on this page. {all ? "Try fewer words." : "Try searching all accessible projects."}</p>}
      <ul className="divide-y">
        {pulls.map(p => <li key={p.id}><Link href={all ? p.href + "&scope=workspace" : p.href} className="block space-y-1 py-4 hover:text-primary">
          <span className="text-xs text-muted-foreground">Pull request · {p.repository}</span>
          <p className="break-words font-medium">#{p.number} {p.title}</p>
        </Link></li>)}
        {hits.slice(0,pageSize).map(hit => <li key={hit.type + hit.id}>
          <Link className="block space-y-1 py-4 hover:text-primary" href={searchHref(hit)}>
            <span className="text-xs text-muted-foreground">{hit.type} · {hit.project}{hit.type === "Message" && " · Open channel"}</span>
            <p className="break-words font-medium">{hit.title || "Untitled draft"}</p>
            {hit.excerpt && <p className="line-clamp-3 max-w-3xl break-words text-sm text-muted-foreground">{hit.excerpt}</p>}
          </Link>
        </li>)}
      </ul>
      {(page > 1 || hasMore) && <nav className="flex items-center gap-4 text-sm" aria-label="Search pages">
        {page > 1 && <Link className="underline" href={href(page - 1)}>Previous</Link>}
        Page {page}
        {hasMore && <Link className="underline" href={href(page + 1)}>Next</Link>}
      </nav>}
    </>}
  </WorkPage>;
}
