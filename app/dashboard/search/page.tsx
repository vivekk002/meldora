import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CheckSquare, FileText, Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { workspaceResourceScope } from "@/lib/workspace-authorization";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";

interface SearchPageProps {
  searchParams: Promise<{ q?: string | string[] }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const params = await searchParams;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const query = rawQuery?.trim() ?? "";
  const isQueryValid = query.length >= 2 && query.length <= 100;

  let documents: { id: string; title: string }[] = [];
  let tasks: { id: string; title: string }[] = [];
  let hasWorkspace = true;

  if (isQueryValid) {
    const membership = await getActiveWorkspace(session.user.id);

    hasWorkspace = Boolean(membership);

    if (membership) {
      const project = await getActiveProject(session.user.id, membership.workspaceId);
      if (project) {
      [documents, tasks] = await Promise.all([
        prisma.document.findMany({
          where: {
            workspaceId: membership.workspaceId,
            ...workspaceResourceScope(session.user.id, "read"),
            ...projectWorkScope(session.user.id, project.id, "view_work"),
            title: { contains: query, mode: "insensitive" },
          },
          select: { id: true, title: true },
          orderBy: { updatedAt: "desc" },
          take: 5,
        }),
        prisma.task.findMany({
          where: {
            workspaceId: membership.workspaceId,
            ...workspaceResourceScope(session.user.id, "read"),
            ...projectWorkScope(session.user.id, project.id, "view_work"),
            title: { contains: query, mode: "insensitive" },
          },
          select: { id: true, title: true },
          orderBy: { updatedAt: "desc" },
          take: 5,
        }),
      ]);
      }
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Search</h1>
        {query && query.length <= 100 && (
          <p className="text-sm text-muted-foreground">
            Results for “{query}”
          </p>
        )}
      </header>

      {!query ? (
        <p className="text-muted-foreground">
          Enter at least 2 characters to search documents and tasks.
        </p>
      ) : query.length > 100 ? (
        <p className="text-muted-foreground">
          Search terms must be 100 characters or fewer.
        </p>
      ) : query.length < 2 ? (
        <p className="text-muted-foreground">
          Enter at least 2 characters to search documents and tasks.
        </p>
      ) : !hasWorkspace ? (
        <p className="text-muted-foreground">
          Join or create a workspace before searching.
        </p>
      ) : documents.length === 0 && tasks.length === 0 ? (
        <p className="text-muted-foreground">
          No documents or tasks matched “{query}”.
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          {documents.length > 0 && (
            <section aria-labelledby="document-results-heading">
              <h2
                id="document-results-heading"
                className="mb-2 text-lg font-medium"
              >
                Documents
              </h2>
              <ul className="divide-y rounded-lg border">
                {documents.map((document) => (
                  <li key={document.id}>
                    <Link
                      href={`/dashboard/documents/${encodeURIComponent(document.id)}`}
                      className="flex items-center gap-3 p-3 transition-colors hover:bg-accent"
                    >
                      <FileText
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span className="truncate">{document.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tasks.length > 0 && (
            <section aria-labelledby="task-results-heading">
              <h2
                id="task-results-heading"
                className="mb-2 text-lg font-medium"
              >
                Tasks
              </h2>
              <ul className="divide-y rounded-lg border">
                {tasks.map((task) => (
                  <li key={task.id}>
                    <Link
                      href={`/dashboard/tasks?task=${encodeURIComponent(task.id)}`}
                      className="flex items-center gap-3 p-3 transition-colors hover:bg-accent"
                    >
                      <CheckSquare
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span className="truncate">{task.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {!query && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Search className="size-4" aria-hidden="true" />
          <span>Search is limited to your selected project.</span>
        </div>
      )}
    </div>
  );
}
