import { NextRequest, NextResponse } from "next/server";
import { decisionContext, decisionError } from "@/lib/decision-api";
import { prisma } from "@/lib/prisma";
import { projectWorkScope } from "@/lib/active-project";

export async function GET(request: NextRequest) {
  try {
    const { workspaceId, userId, projectId } = await decisionContext();
    const params = request.nextUrl.searchParams;
    const kind = params.get("kind");
    const query = (params.get("q") ?? "").trim();
    const page = Number(params.get("page") ?? 0);
    if (!['task', 'document', 'decision', 'linkable-decision'].includes(kind ?? '') || query.length > 100 || !Number.isSafeInteger(page) || page < 0 || page > 10000) {
      return NextResponse.json({ error: "Invalid search" }, { status: 400 });
    }
    const where = { workspaceId, ...projectWorkScope(userId, projectId, "view_work"), title: { contains: query, mode: 'insensitive' as const } };
    const args = { select: { id: true, title: true }, orderBy: [{ title: 'asc' as const }, { id: 'asc' as const }], skip: page * 20, take: 21 };
    const rows = kind === 'task' ? await prisma.task.findMany({ where, ...args }) : kind === 'document' ? await prisma.document.findMany({ where, ...args }) : await prisma.decision.findMany({ where: { ...where, status: kind === 'linkable-decision' ? { not: 'SUPERSEDED' } : 'DECIDED' }, ...args });
    return NextResponse.json({ items: rows.slice(0, 20), hasMore: rows.length > 20 });
  } catch (error) { return decisionError(error); }
}
