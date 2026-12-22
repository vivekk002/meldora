import { decisionContext, decisionError } from "@/lib/decision-api";
import { DecisionError, getDecision } from "@/lib/decision-service";
import { exportRecord, markdownDownload } from "@/lib/decision-export";
import { linkedPulls } from "@/lib/github/linked-pulls";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const scope = await decisionContext();
    const { id } = await context.params;
    const record = await getDecision(scope.userId, scope.workspaceId, scope.projectId, id);
    if (!record) throw new DecisionError("Decision not found", 404);
    const { pulls, unavailable } = await linkedPulls(scope, { kind: "decision", id });
    const origin = new URL(request.url).origin;
    const slug = record.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80).replace(/^-|-$/g, "");
    return markdownDownload("adr-" + (slug || "decision"), exportRecord(record, origin, { pulls, unavailable }));
  } catch (error) { return decisionError(error); }
}
