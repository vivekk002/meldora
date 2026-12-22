import { NextResponse } from "next/server";
import { decisionContext, decisionError } from "@/lib/decision-api";
import { updateDecisionSchema } from "@/lib/decision-validation";
import { deleteDecisionDraft, getDecision, updateDecision } from "@/lib/decision-service";
import { readBoundedJson } from "@/lib/bounded-json";
import { DECISION_JSON_BODY_MAX_BYTES, SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const { id } = await params;
    const decision = await getDecision(userId, workspaceId, projectId, id);
    return decision ? NextResponse.json(decision) : NextResponse.json({ error: "Decision not found" }, { status: 404 });
  } catch (error) { return decisionError(error); }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const { id } = await params;
    const parsedBody = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
    if ("error" in parsedBody) return NextResponse.json({ error: parsedBody.error === "too_large" ? "Decision request is too large" : "Draft version required" }, { status: parsedBody.error === "too_large" ? 413 : 400 });
    const body = parsedBody.value;
    if (!body || typeof body !== "object" || !("expectedVersion" in body) || !Number.isSafeInteger(body.expectedVersion) || (body.expectedVersion as number) < 0) {
      return NextResponse.json({ error: "Draft version required" }, { status: 400 });
    }
    await deleteDecisionDraft(userId, workspaceId, projectId, id, body.expectedVersion as number);
    return NextResponse.json({ ok: true });
  } catch (error) { return decisionError(error); }
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const { id } = await params;
    const body = await readBoundedJson(request, DECISION_JSON_BODY_MAX_BYTES);
    if ("error" in body) return NextResponse.json({ error: body.error === "too_large" ? "Decision request is too large" : "Invalid decision input" }, { status: body.error === "too_large" ? 413 : 400 });
    const parsed = updateDecisionSchema.safeParse(body.value);
    if (!parsed.success) return NextResponse.json({ error: "Invalid decision input", details: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 });
    return NextResponse.json(await updateDecision(userId, workspaceId, projectId, id, parsed.data));
  } catch (error) { return decisionError(error); }
}
