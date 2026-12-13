import { NextResponse } from "next/server";
import { decisionContext, decisionError } from "@/lib/decision-api";
import { createDecisionSchema } from "@/lib/decision-validation";
import { createDecision, listDecisions } from "@/lib/decision-service";

export async function GET(request: Request) {
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page") ?? 0);
    const query = (params.get("q") ?? "").trim();
    if (!Number.isSafeInteger(page) || page < 0 || page > 10000 || query.length > 100) return NextResponse.json({ error: "Invalid search" }, { status: 400 });
    return NextResponse.json(await listDecisions(userId, workspaceId, projectId, page, query));
  } catch (error) { return decisionError(error); }
}

export async function POST(request: Request) {
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const parsed = createDecisionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Invalid decision input", details: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 });
    return NextResponse.json(await createDecision(userId, workspaceId, projectId, parsed.data), { status: 201 });
  } catch (error) { return decisionError(error); }
}
