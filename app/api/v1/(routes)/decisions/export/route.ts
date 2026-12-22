import { decisionContext, decisionError } from "@/lib/decision-api";
import { DecisionError, exportDecisionBatch } from "@/lib/decision-service";
import { linkedPulls } from "@/lib/github/linked-pulls";
import { exportRecord, markdownDownload } from "@/lib/decision-export";

export async function GET(request: Request) {
  try {
    const scope = await decisionContext();
    const { userId, workspaceId, projectId } = scope;
    const url = new URL(request.url);
    if (url.searchParams.get("project") !== projectId) throw new DecisionError("Reload the current project before exporting.", 409);
    const { pulls, unavailable } = await linkedPulls(scope, { kind: "export" });
    const byDecision = new Map<string, typeof pulls>();
    for (const pull of pulls) {
      for (const id of pull.decisionIds ?? []) {
        const group = byDecision.get(id) ?? [];
        group.push(pull);
        byDecision.set(id, group);
      }
    }
    let after: string | undefined;
    const encoder = new TextEncoder();
    return markdownDownload("decision-log", new ReadableStream<Uint8Array>({
      start(controller) { controller.enqueue(encoder.encode("<!-- Meldora decision log -->\n# Project decision log\n")); },
      async pull(controller) {
        const batch = await exportDecisionBatch(userId, workspaceId, projectId, after);
        if (!batch.length) { controller.close(); return; }
        for (const record of batch) {
          const body = exportRecord(record, url.origin, { pulls: byDecision.get(record.id) ?? [], unavailable });
          controller.enqueue(encoder.encode("\n---\n\n" + body));
          after = record.id;
        }
      },
    }));
  } catch (error) { return decisionError(error); }
}
