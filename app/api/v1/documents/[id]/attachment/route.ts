import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return NextResponse.json({ error: "File not found" }, { status: 404 });
  const { id } = await params;
  const rows = await prisma.$queryRaw<{ fileName: string; data: Uint8Array }[]>`
    SELECT a."fileName", a."data" FROM "DocumentAttachment" a
    JOIN "Document" d ON d."id" = a."documentId"
    JOIN "WorkspaceMember" m ON m."workspaceId" = d."workspaceId"
    WHERE d."id" = ${id} AND d."workspaceId" = ${membership.workspaceId} AND m."userId" = ${session.user.id}
    LIMIT 1`;
  const file = rows[0];
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });
  return new Response(new Uint8Array(file.data), { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="download"; filename*=UTF-8''${encodeURIComponent(file.fileName).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)}`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
}
