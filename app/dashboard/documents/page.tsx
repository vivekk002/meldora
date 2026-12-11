import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import DocumentsClient from "@/components/documents/documents-client";
import NoWorkspace from "@/components/dashboard/no-workspace";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { hasWorkspaceCapability, workspaceResourceScope } from "@/lib/workspace-authorization";

export default async function DocumentsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const membership = await getActiveWorkspace(session.user.id);

  if (!membership) {
    return <NoWorkspace />;
  }

  const documents = await prisma.document.findMany({
    where: { workspaceId: membership.workspaceId, ...workspaceResourceScope(session.user.id, "read") },
    orderBy: { updatedAt: "desc" },
    include: { author: { select: { name: true, image: true } } },
  });

  const serialized = documents.map((d) => ({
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
    />
  );
}
