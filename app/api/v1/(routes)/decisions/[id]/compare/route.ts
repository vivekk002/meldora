import { NextResponse } from "next/server";
import { decisionContext, decisionError } from "@/lib/decision-api";
import { projectWorkScope } from "@/lib/active-project";
import { compareDecisions } from "@/lib/decision-history";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const { id } = await context.params;
    const query = new URL(request.url).searchParams;
    const from = query.get("from"), to = query.get("to");
    if (!from || !to || from === to || from.length > 128 || to.length > 128) {
      return NextResponse.json({ error: "Choose two revisions." }, { status: 400 });
    }
    const rows = await prisma.decisionRevision.findMany({
      where: { decisionId: id, id: { in: [from, to] }, decision: { is: { workspaceId, ...projectWorkScope(userId, projectId, "view_work") } } },
      select: { id: true, snapshot: true },
    });
    if (rows.length !== 2) return NextResponse.json({ error: "Revision unavailable." }, { status: 404 });
    const snapshot = (key: string) => rows.find(r => r.id === key)?.snapshot as Parameters<typeof compareDecisions>[0];
    return NextResponse.json({ changes: compareDecisions(snapshot(from), snapshot(to)) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return decisionError(error); }
}
