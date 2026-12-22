import { attachmentRejection } from "@/lib/attachment-scan";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { getActiveProject, projectWorkScope } from "@/lib/active-project";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return NextResponse.json({ error: "File not found" }, { status: 404 });
  const project = await getActiveProject(session.user.id, membership.workspaceId);
  if (!project) return NextResponse.json({ error: "File not found" }, { status: 404 });
  const { id } = await params;
  const document = await prisma.document.findFirst({ where: { id, workspaceId: membership.workspaceId, ...projectWorkScope(session.user.id, project.id, "view_work") }, select: { attachment: { select: { fileName: true, data: true } } } });
  const file = document?.attachment;
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });
  const rejection = await attachmentRejection(file.data);
  if (rejection) return rejection;
  return new Response(new Uint8Array(file.data), { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="download"; filename*=UTF-8''${encodeURIComponent(file.fileName).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)}`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
}
