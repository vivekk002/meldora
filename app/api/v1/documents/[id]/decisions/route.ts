import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { changeDecisionDocument, DecisionError } from "@/lib/decision-service";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { getActiveProject } from "@/lib/active-project";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

async function change(request: Request, { params }: { params: Promise<{ id: string }> }, remove: boolean) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const project = await getActiveProject(session.user.id, membership.workspaceId);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const { id } = await params;
  const input = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in input && input.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  const body = ("value" in input ? input.value : null) as { decisionId?: unknown } | null;
  if (typeof body?.decisionId !== "string" || !body.decisionId || body.decisionId.length > 128) return NextResponse.json({ error: "Invalid decision" }, { status: 400 });
  try { await changeDecisionDocument(session.user.id, membership.workspaceId, project.id, body.decisionId, id, remove); return NextResponse.json({ ok: true }); }
  catch (error) {
    if (error instanceof DecisionError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Write access required" }, { status: 403 });
    return NextResponse.json({ error: "Could not update decision link" }, { status: 500 });
  }
}

export async function POST(request: Request, params: { params: Promise<{ id: string }> }) { return change(request, params, false); }
export async function DELETE(request: Request, params: { params: Promise<{ id: string }> }) { return change(request, params, true); }
