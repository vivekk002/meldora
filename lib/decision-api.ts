import "server-only";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { getActiveProject } from "@/lib/active-project";
import { WorkspaceWriteDenied } from "@/lib/workspace-authorization";
import { DecisionError } from "@/lib/decision-service";
import { logger } from "@/lib/logger";
import { NextResponse } from "next/server";

export async function decisionContext() {
  const session = await auth();
  if (!session?.user.id) throw new DecisionError("Unauthorized", 401);
  const membership = await getActiveWorkspace(session.user.id);
  if (!membership) throw new DecisionError("Workspace not found", 404);
  const project = await getActiveProject(session.user.id, membership.workspaceId);
  if (!project) throw new DecisionError("Project not found", 404);
  return { userId: session.user.id, workspaceId: membership.workspaceId, projectId: project.id };
}

export function decisionError(error: unknown) {
  if (error instanceof WorkspaceWriteDenied) return NextResponse.json({ error: "Decision not found or write access denied" }, { status: 404 });
  if (error instanceof DecisionError) return NextResponse.json({ error: error.message }, { status: error.status });
  logger.error("Decision request failed", { error });
  return NextResponse.json({ error: "Unable to complete request" }, { status: 500 });
}
