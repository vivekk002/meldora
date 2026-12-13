import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import DocumentEditor from "@/components/documents/editor";
import DocumentReader from "@/components/documents/document-reader";
import { RelatedWork } from "@/components/documents/related-work";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";
import { canAccessProject } from "@/lib/project-authorization";
import { getWorkLinkContext } from "@/lib/work-link-context";
import { WorkContextSwitch } from "@/components/dashboard/work-context-switch";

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
  const target = await getWorkLinkContext(session.user.id, "document", id);
  if (!target) notFound();
  const active = await getActiveWorkspace(session.user.id);
  if (!active) notFound();
  const project = await getActiveProject(session.user.id, active.workspaceId);
  if (target.workspaceId !== active.workspaceId || target.projectId !== project?.id) return <WorkContextSwitch kind="document" id={id} />;
  if (!project) notFound();

  const document = await prisma.document.findFirst({
    where: {
      id,
      workspaceId: active.workspaceId,
      ...projectWorkScope(session.user.id, project.id, "view_work"),
    },
    include: { author: { select: { name: true } }, attachment: { select: { fileName: true, size: true } }, decisionLinks: { where: { decision: { is: { workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") } } }, select: { decision: { select: { id: true, title: true, status: true } } }, orderBy: { createdAt: "desc" } } },
  });

  if (!document) {
    notFound();
  }

  const membership = await prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: session.user.id, workspaceId: document.workspaceId } } });
  if (!membership) notFound();
  const canWrite = await canAccessProject(session.user.id, active.workspaceId, project.id, "manage_documents");
  const canEdit = canWrite && (membership.role === "ADMIN" || document.authorId === session.user.id);
  const editing = (await searchParams).edit === "1" && canEdit;
  const attachment = document.attachment;
  const links = await prisma.documentTaskLink.findMany({ where: { documentId: document.id, workspaceId: active.workspaceId, task: { is: { workspaceId: active.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") } } }, select: { task: { select: { id: true, title: true } } }, orderBy: { createdAt: "desc" } });
  const tasks = links.map((link) => link.task);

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
      <RelatedWork documentId={document.id} tasks={tasks} decisions={document.decisionLinks.map(({ decision }) => decision)} canWrite={canWrite} />
    </div>
  );
}
