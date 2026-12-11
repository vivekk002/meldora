import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { changeDecisionDocument, DecisionError } from "@/lib/decision-service";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";

async function change(request: Request, { params }: { params: Promise<{ id: string }> }, remove: boolean) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (typeof body?.decisionId !== "string" || !body.decisionId || body.decisionId.length > 128) return NextResponse.json({ error: "Invalid decision" }, { status: 400 });
  try { await changeDecisionDocument(session.user.id, membership.workspaceId, body.decisionId, id, remove); return NextResponse.json({ ok: true }); }
  catch (error) {
    if (error instanceof DecisionError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Write access required" }, { status: 403 });
    return NextResponse.json({ error: "Could not update decision link" }, { status: 500 });
  }
}

export async function POST(request: Request, params: { params: Promise<{ id: string }> }) { return change(request, params, false); }
export async function DELETE(request: Request, params: { params: Promise<{ id: string }> }) { return change(request, params, true); }
