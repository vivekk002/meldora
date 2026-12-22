import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject } from "@/lib/active-project";
import { searchHref, searchProjectWork } from "@/lib/project-search";
import { logger } from "@/lib/logger";

export async function GET(request: Request) {
  try {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 2 || query.length > 100) return NextResponse.json({ error: "Enter 2 to 100 characters." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const membership = await getActiveWorkspace(session.user.id);
  const project = membership && await getActiveProject(session.user.id, membership.workspaceId);
  if (!membership || !project) return NextResponse.json({ workspaceId: membership?.workspaceId ?? null, projectId: null, items: [] }, { headers: { "Cache-Control": "private, no-store" } });
  const results = await searchProjectWork({ userId: session.user.id, workspaceId: membership.workspaceId, projectId: project.id, query, take: 6, mode: "suggestions" });
  const items = results.map(hit => ({ id: hit.id, title: hit.title, type: hit.type, href: searchHref(hit) }));
  return NextResponse.json({ workspaceId: membership.workspaceId, projectId: project.id, items }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    // Avoid logging request URLs or database messages that may contain search terms.
    logger.error("Search suggestions failed", { errorName: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ error: "Search suggestions are unavailable." }, { status: 500, headers: { "Cache-Control": "private, no-store" } });
  }
}
