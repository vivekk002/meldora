import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import DocumentsClient from "@/components/documents/documents-client";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { hasWorkspaceCapability, workspaceResourceScope } from "@/lib/workspace-authorization";

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string; page?: string }> }) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const membership = await getActiveWorkspace(session.user.id);

  if (!membership) {
    return <NoWorkspace />;
  }

  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 200) : "";
  const sort = params.sort === "name" ? "name" : "recent";
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Math.min(Number(params.page), 1000) : 0;
  const documents = await prisma.document.findMany({
    where: { workspaceId: membership.workspaceId, ...workspaceResourceScope(session.user.id, "read"), title: { contains: query, mode: "insensitive" } },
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
    canDelete: hasWorkspaceCapability(membership.role, "write") && (membership.role === "ADMIN" || d.authorId === session.user.id),
  }));

  return (
    <DocumentsClient
      workspaceId={membership.workspaceId}
      initialDocuments={serialized}
      canWrite={hasWorkspaceCapability(membership.role, "write")}
      initialQuery={query}
      initialSort={sort}
      page={page}
      hasMore={documents.length > 50}
    />
  );
}
