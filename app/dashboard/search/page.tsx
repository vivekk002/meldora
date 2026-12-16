import { auth } from "@/lib/auth";
import { BookOpenCheck, CheckSquare, FileText } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject } from "@/lib/active-project";
import { searchProjectWork } from "@/lib/project-search";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { WorkPage } from "@/components/dashboard/work-page";

interface SearchPageProps {
  searchParams: Promise<{ q?: string | string[] }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const params = await searchParams;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const query = rawQuery?.trim() ?? "";
  const isQueryValid = query.length >= 2 && query.length <= 100;
  const membership = await getActiveWorkspace(session.user.id);
  const project = membership ? await getActiveProject(session.user.id, membership.workspaceId) : null;

  let documents: { id: string; title: string }[] = [];
  let tasks: { id: string; title: string }[] = [];
  let decisions: { id: string; title: string }[] = [];

  if (isQueryValid && membership && project) {
    ({ documents, tasks, decisions } = await searchProjectWork(session.user.id, membership.workspaceId, project.id, query));
  }

  return (
    <WorkPage>
      <header className="flex flex-col gap-1 border-b border-border pb-4">
        <p className="text-xs font-medium text-muted-foreground">{membership && project ? `${membership.workspace.name} / ${project.name}` : "Project search"}</p>
        <h1 className="mt-0.5 text-balance text-2xl font-semibold tracking-tight">Search</h1>
        {membership && project ? (
          <p className="text-pretty text-sm text-muted-foreground">Searching project <strong className="text-foreground">{project.name}</strong> in workspace <strong className="text-foreground">{membership.workspace.name}</strong>. Switch projects to search elsewhere.</p>
        ) : (
          <p className="text-pretty text-sm text-muted-foreground">Search is limited to an accessible project in your current workspace.</p>
        )}
        <p id="search-scope" className="max-w-3xl text-pretty text-xs leading-5 text-muted-foreground">Search document titles, task titles and descriptions, and decision titles, questions, context, outcomes and rationale. Document contents, attachments, decision alternatives and chat are not searched. Up to 5 recent matches per type.</p>
      </header>

      <form action="/dashboard/search" method="get" className="flex flex-wrap gap-2 rounded-xl border border-border bg-card p-3.5">
        <label htmlFor="project-search" className="sr-only">Search this project</label>
        <Input key={query} id="project-search" name="q" type="search" defaultValue={query} minLength={2} maxLength={100} aria-describedby="search-scope" placeholder={project ? `Search ${project.name}...` : "Search this project"} className="h-9 min-w-0 flex-1" />
        <Button type="submit" size="sm" className="h-9">Search</Button>
      </form>

      {!membership ? (
        <p className="text-sm text-muted-foreground">Join or create a workspace before searching. <Link href="/dashboard" className="text-primary underline underline-offset-4">Your workspaces</Link></p>
      ) : !project ? (
        <p className="text-sm text-muted-foreground">You don&apos;t have an accessible project to search in this workspace. <Link href="/dashboard/projects" className="text-primary underline underline-offset-4">View projects</Link> or ask a workspace admin for access.</p>
      ) : !query ? (
        <p className="text-sm text-muted-foreground">Enter at least 2 characters to search this project.</p>
      ) : query.length > 100 ? (
        <p className="text-sm text-muted-foreground">Search terms must be 100 characters or fewer.</p>
      ) : query.length < 2 ? (
        <p className="text-sm text-muted-foreground">Enter at least 2 characters to search this project.</p>
      ) : documents.length === 0 && tasks.length === 0 && decisions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">No matching documents, tasks or decisions in {project.name} for “{query}”.</p>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Results for “{query}” in {project.name}</p>
          <div className="grid items-start gap-5 lg:grid-cols-3">
            {decisions.length > 0 && <section aria-labelledby="decision-results-heading" className="min-w-0">
              <div className="mb-2 flex items-baseline justify-between gap-2"><h2 id="decision-results-heading" className="text-base font-semibold">Decisions</h2><span className="text-xs tabular-nums text-muted-foreground">{decisions.length}</span></div>
              <ul className="divide-y divide-border/70 rounded-xl border bg-card">{decisions.map((decision) => <li key={decision.id}><Link href={`/dashboard/decisions?decision=${encodeURIComponent(decision.id)}`} className="flex items-center gap-3 p-3 text-sm transition-colors hover:bg-accent"><BookOpenCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="truncate">{decision.title || "Untitled draft"}</span></Link></li>)}</ul>
            </section>}
            {documents.length > 0 && <section aria-labelledby="document-results-heading" className="min-w-0">
              <div className="mb-2 flex items-baseline justify-between gap-2"><h2 id="document-results-heading" className="text-base font-semibold">Documents</h2><span className="text-xs tabular-nums text-muted-foreground">{documents.length}</span></div>
              <ul className="divide-y divide-border/70 rounded-xl border bg-card">{documents.map((document) => <li key={document.id}><Link href={`/dashboard/documents/${encodeURIComponent(document.id)}`} className="flex items-center gap-3 p-3 text-sm transition-colors hover:bg-accent"><FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="truncate">{document.title}</span></Link></li>)}</ul>
            </section>}
            {tasks.length > 0 && <section aria-labelledby="task-results-heading" className="min-w-0">
              <div className="mb-2 flex items-baseline justify-between gap-2"><h2 id="task-results-heading" className="text-base font-semibold">Tasks</h2><span className="text-xs tabular-nums text-muted-foreground">{tasks.length}</span></div>
              <ul className="divide-y divide-border/70 rounded-xl border bg-card">{tasks.map((task) => <li key={task.id}><Link href={`/dashboard/tasks?task=${encodeURIComponent(task.id)}`} className="flex items-center gap-3 p-3 text-sm transition-colors hover:bg-accent"><CheckSquare className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="truncate">{task.title}</span></Link></li>)}</ul>
            </section>}
          </div>
        </div>
      )}
    </WorkPage>
  );
}
