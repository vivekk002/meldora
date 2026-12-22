import { NextResponse } from "next/server";
import { decisionContext, decisionError } from "@/lib/decision-api";
import { projectWorkScope } from "@/lib/active-project";
import { linkedPulls } from "@/lib/github/linked-pulls";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const kind = params.get("kind");
  const id = params.get("id");
  if (!id || id.length > 128 || (kind !== "task" && kind !== "decision")) {
    return NextResponse.json({ error: "Invalid record." }, { status: 400 });
  }
  try {
    const ctx = await decisionContext();
    const scope = { workspaceId: ctx.workspaceId, ...projectWorkScope(ctx.userId, ctx.projectId, "view_work") };
    const [github, decisions] = await Promise.all([
      linkedPulls(ctx, { kind, id }),
      kind === "task" ? prisma.decision.findMany({
        where: { ...scope, links: { some: { taskId: id, task: { is: scope } } } },
        select: { id: true, title: true, status: true },
        orderBy: { updatedAt: "desc" },
      }) : [],
    ]);
    return NextResponse.json({ ...github, decisions }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return decisionError(error); }
}
