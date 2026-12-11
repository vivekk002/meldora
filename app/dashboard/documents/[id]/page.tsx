import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import DocumentEditor from "@/components/documents/editor";
import DocumentReader from "@/components/documents/document-reader";
import { RelatedWork } from "@/components/documents/related-work";
import { hasWorkspaceCapability } from "@/lib/workspace-authorization";
import { getActiveWorkspace } from "@/lib/active-workspace";

export default async function DocumentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { id } = await params;
  const active = await getActiveWorkspace(session.user.id);
  if (!active) notFound();

  const document = await prisma.document.findFirst({
    where: {
      id,
      workspaceId: active.workspaceId,
      workspace: { members: { some: { userId: session.user.id } } },
    },
    include: { author: { select: { name: true } }, decisionLinks: { select: { decision: { select: { id: true, title: true, status: true } } }, orderBy: { createdAt: "desc" } } },
  });

  if (!document) {
    notFound();
  }

  const membership = await prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: session.user.id, workspaceId: document.workspaceId } } });
  if (!membership) notFound();
  const canEdit = hasWorkspaceCapability(membership.role, "write") && (membership.role === "ADMIN" || document.authorId === session.user.id);
  const editing = (await searchParams).edit === "1" && canEdit;
  const attachments = await prisma.$queryRaw<{ fileName: string; size: number }[]>`SELECT a."fileName", a."size" FROM "DocumentAttachment" a JOIN "Document" d ON d."id" = a."documentId" JOIN "WorkspaceMember" m ON m."workspaceId" = d."workspaceId" WHERE d."id" = ${document.id} AND d."workspaceId" = ${active.workspaceId} AND m."userId" = ${session.user.id} LIMIT 1`;
  const attachment = attachments[0];
  const tasks = await prisma.$queryRaw<{ id: string; title: string }[]>`SELECT t."id", t."title" FROM "DocumentTaskLink" l JOIN "Task" t ON t."id" = l."taskId" AND t."workspaceId" = l."workspaceId" JOIN "WorkspaceMember" m ON m."workspaceId" = l."workspaceId" WHERE l."documentId" = ${document.id} AND l."workspaceId" = ${active.workspaceId} AND m."userId" = ${session.user.id} ORDER BY l."createdAt" DESC`;

  return (
    <div className="flex flex-col gap-4">
      {editing ? <DocumentEditor
        documentId={document.id}
        initialTitle={document.title}
        initialContent={document.content}
        canWrite={canEdit}
        author={document.author.name || "Unknown"}
        updatedAt={document.updatedAt.toISOString()}
      /> : <DocumentReader id={document.id} title={document.title} content={document.content} author={document.author.name || "Unknown"} updatedAt={document.updatedAt.toISOString()} canEdit={canEdit} />}
      {attachment && <section className="rounded-lg border bg-card p-5" aria-label="Uploaded file"><h2 className="font-medium">Uploaded file</h2><p className="mt-1 break-all text-sm text-muted-foreground">{attachment.fileName} · {(attachment.size / 1024 / 1024).toFixed(2)} MB</p><a href={`/api/v1/documents/${encodeURIComponent(document.id)}/attachment`} download className="mt-3 inline-block text-sm font-medium text-primary underline underline-offset-4">Download file</a></section>}
      <RelatedWork documentId={document.id} tasks={tasks} decisions={document.decisionLinks.map(({ decision }) => decision)} canWrite={hasWorkspaceCapability(membership.role, "write")} />
    </div>
  );
}
