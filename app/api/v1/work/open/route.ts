import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { ACTIVE_WORKSPACE_COOKIE } from "@/lib/active-workspace";
import { ACTIVE_PROJECT_COOKIE } from "@/lib/active-project";
import { getWorkLinkContext, type WorkLinkKind } from "@/lib/work-link-context";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const input = await readBoundedJson(request, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in input && input.error === "too_large") return NextResponse.json({ error: "Request is too large" }, { status: 413 });
  const body = ("value" in input ? input.value : null) as { kind?: unknown; id?: unknown } | null;
  if (!body || typeof body.kind !== "string" || !["task", "document", "decision", "channel"].includes(body.kind) || typeof body.id !== "string" || !body.id || body.id.length > 128) return NextResponse.json({ error: "Invalid work link" }, { status: 400 });
  const context = await getWorkLinkContext(session.user.id, body.kind as WorkLinkKind, body.id);
  if (!context) return NextResponse.json({ error: "This item is unavailable or you no longer have access." }, { status: 404 });
  const response = NextResponse.json({ ok: true });
  const options = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 };
  response.cookies.set(ACTIVE_WORKSPACE_COOKIE, context.workspaceId, options);
  if (context.projectId) response.cookies.set(ACTIVE_PROJECT_COOKIE, context.projectId, options);
  else response.cookies.delete(ACTIVE_PROJECT_COOKIE);
  return response;
}
