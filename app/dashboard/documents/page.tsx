import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import DocumentsClient from "@/components/documents/documents-client";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { canAccessProject } from "@/lib/project-authorization";
import Link from "next/link";

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string; page?: string; new?: string }> }) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const membership = await getActiveWorkspace(session.user.id);

  if (!membership) {
    return <NoWorkspace />;
  }
  const project = await getActiveProject(session.user.id, membership.workspaceId);
  if (!project) return <p className="text-sm text-muted-foreground">Choose an accessible project in <Link href="/dashboard/projects" className="underline">Projects</Link> before working with documents.</p>;
  const canWrite = await canAccessProject(session.user.id, membership.workspaceId, project.id, "manage_documents");

  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 200) : "";
  const sort = params.sort === "name" ? "name" : "recent";
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Math.min(Number(params.page), 1000) : 0;
  const documents = await prisma.document.findMany({
    where: { workspaceId: membership.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work"), title: { contains: query, mode: "insensitive" } },
    orderBy: sort === "name" ? [{ title: "asc" }, { id: "asc" }] : [{ updatedAt: "desc" }, { id: "desc" }],
    skip: page * 50,
    take: 51,
    select: { id: true, title: true, createdAt: true, updatedAt: true, authorId: true, author: { select: { name: true, image: true } } },
  });

  const serialized = documents.slice(0, 50).map((d) => ({
    id: d.id,
    title: d.title,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
    author: { name: d.author.name, image: d.author.image },
    canDelete: canWrite && (membership.role === "ADMIN" || d.authorId === session.user.id),
  }));

  return (
    <DocumentsClient
      workspaceId={membership.workspaceId}
      initialDocuments={serialized}
      canWrite={canWrite}
      initialCreate={canWrite && params.new === "1"}
      initialQuery={query}
      initialSort={sort}
      page={page}
      hasMore={documents.length > 50}
    />
  );
}
