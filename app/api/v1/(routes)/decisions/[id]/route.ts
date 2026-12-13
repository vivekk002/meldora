import { NextResponse } from "next/server";
import { decisionContext, decisionError } from "@/lib/decision-api";
import { updateDecisionSchema } from "@/lib/decision-validation";
import { getDecision, updateDecision } from "@/lib/decision-service";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const { id } = await params;
    const decision = await getDecision(userId, workspaceId, projectId, id);
    return decision ? NextResponse.json(decision) : NextResponse.json({ error: "Decision not found" }, { status: 404 });
  } catch (error) { return decisionError(error); }
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const { id } = await params;
    const parsed = updateDecisionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Invalid decision input", details: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 });
    return NextResponse.json(await updateDecision(userId, workspaceId, projectId, id, parsed.data));
  } catch (error) { return decisionError(error); }
}
