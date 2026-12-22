import { NextResponse } from "next/server";
import { decisionContext, decisionError } from "@/lib/decision-api";
import { createDecisionSchema } from "@/lib/decision-validation";
import { maxImportCount } from "@/lib/decision-markdown";
import { createDecision, importDecisions, listDecisions } from "@/lib/decision-service";
import { readBoundedJson } from "@/lib/bounded-json";
import { DECISION_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

export async function GET(request: Request) {
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page") ?? 0);
    const query = (params.get("q") ?? "").trim();
    if (!Number.isSafeInteger(page) || page < 0 || page > 10000 || query.length > 100) return NextResponse.json({ error: "Invalid search" }, { status: 400 });
    return NextResponse.json(await listDecisions(userId, workspaceId, projectId, page, query, params.get("reviews") === "1"));
  } catch (error) { return decisionError(error); }
}

export async function POST(request: Request) {
  try {
    const { userId, workspaceId, projectId } = await decisionContext();
    const intendedProject = request.headers.get("x-meldora-project");
    if (intendedProject && intendedProject !== projectId) {
      return NextResponse.json({ error: "The active project changed. Switch back to this project to save." }, { status: 409 });
    }
    const body = await readBoundedJson(request, DECISION_JSON_BODY_MAX_BYTES);
    if ("error" in body) return NextResponse.json({ error: body.error === "too_large" ? "Decision request is too large" : "Invalid decision input" }, { status: body.error === "too_large" ? 413 : 400 });
    const input = body.value;
    if (Array.isArray(input)) {
      const batch = createDecisionSchema.omit({ ownerId: true, participantIds: true, links: true })
        .refine(d => Boolean(d.title)).array().min(1).max(maxImportCount).safeParse(input);
      if (!batch.success || !intendedProject) return NextResponse.json({ error: "Check the draft titles, fields and selected project." }, { status: 400 });
      return NextResponse.json(await importDecisions(userId, workspaceId, projectId, batch.data), { status: 201 });
    }
    const parsed = createDecisionSchema.safeParse(input);
    if (!parsed.success) return NextResponse.json({ error: "Invalid decision input", details: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 });
    return NextResponse.json(await createDecision(userId, workspaceId, projectId, parsed.data), { status: 201 });
  } catch (error) { return decisionError(error); }
}
