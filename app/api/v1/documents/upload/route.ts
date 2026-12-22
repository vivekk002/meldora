import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { getActiveProject } from "@/lib/active-project";
import { attachmentRejection } from "@/lib/attachment-scan";
import { canAccessProject, lockProjectPermission } from "@/lib/project-authorization";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_BODY_SIZE = MAX_FILE_SIZE + 64 * 1024;

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const project = await getActiveProject(session.user.id, membership.workspaceId);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const origin = request.headers.get("origin");
  try {
    const parsed = new URL(origin || "");
    const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || request.nextUrl.protocol.replace(":", "");
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.protocol !== `${protocol}:` || parsed.host !== request.headers.get("host")) throw new Error("Invalid origin");
  } catch { return NextResponse.json({ error: "Invalid request origin" }, { status: 403 }); }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data;")) return NextResponse.json({ error: "Choose a file to upload" }, { status: 400 });
  const length = Number(request.headers.get("content-length"));
  if (Number.isFinite(length) && length > MAX_BODY_SIZE) return NextResponse.json({ error: "File must be 10 MB or smaller" }, { status: 413 });
  try {
    if (!await canAccessProject(session.user.id, membership.workspaceId, project.id, "manage_documents")) {
      return NextResponse.json({ error: "Document write access required." }, { status: 403 });
    }
    const reader = request.body?.getReader();
    if (!reader) return NextResponse.json({ error: "Choose a file to upload" }, { status: 400 });
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_SIZE) { await reader.cancel(); return NextResponse.json({ error: "File must be 10 MB or smaller" }, { status: 413 }); }
      chunks.push(value);
    }
    const body = Buffer.concat(chunks);
    const form = await new Request(request.url, { method: "POST", headers: { "content-type": request.headers.get("content-type")! }, body }).formData();
    const file = form.get("file");
    if (!(file instanceof File) || !file.name || file.size === 0) return NextResponse.json({ error: "Choose a non-empty file" }, { status: 400 });
    if (file.size > MAX_FILE_SIZE) return NextResponse.json({ error: "File must be 10 MB or smaller" }, { status: 413 });
    const fileName = file.name.replace(/[\x00-\x1f\x7f/\\]/g, "_").slice(0, 200) || "document";
    const bytes = Buffer.from(await file.arrayBuffer());
    const rejection = await attachmentRejection(bytes);
    if (rejection) return rejection;
    const document = await prisma.$transaction(async (tx) => {
      await lockProjectPermission(tx, session.user.id, membership.workspaceId, project.id, "manage_documents");
      const record = await tx.document.create({ data: { title: fileName, content: "", authorId: session.user.id, workspaceId: membership.workspaceId, projectId: project.id } });
      await tx.$executeRaw`INSERT INTO "DocumentAttachment" ("documentId", "fileName", "mimeType", "size", "data") VALUES (${record.id}, ${fileName}, ${file.type.slice(0, 255) || "application/octet-stream"}, ${file.size}, ${bytes})`;
      const activity = await tx.activity.create({ data: { type: "DOCUMENT_CREATED", metadata: JSON.stringify({ title: fileName }), userId: session.user.id, workspaceId: membership.workspaceId, documentId: record.id } });
      const members = await tx.workspaceMember.findMany({ where: { workspaceId: membership.workspaceId, userId: { not: session.user.id } }, select: { userId: true } });
      await tx.notification.createMany({ data: members.map(({ userId }) => ({ recipientId: userId, workspaceId: membership.workspaceId, activityId: activity.id })) });
      return record;
    });
    return NextResponse.json({ id: document.id }, { status: 201 });
  } catch (error) {
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Workspace not found or write access denied" }, { status: 403 });
    return NextResponse.json({ error: "Could not upload this file. Please try again." }, { status: 500 });
  }
}
