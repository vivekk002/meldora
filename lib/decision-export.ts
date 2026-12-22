import "server-only";
import { formatDecision } from "@/lib/decision-markdown";
import type { exportDecisionBatch } from "@/lib/decision-service";
import type { linkedPulls } from "@/lib/github/linked-pulls";

type RecordData = Awaited<ReturnType<typeof exportDecisionBatch>>[number];
type References = Awaited<ReturnType<typeof linkedPulls>>;

export function exportRecord(record: RecordData, origin: string, { pulls, unavailable }: References) {
  const references = record.links.flatMap(({ task, document }) => {
    if (task) return [`Task · ${task.title} <${origin}/dashboard/tasks?task=${encodeURIComponent(task.id)}>`];
    if (document) return [`Document · ${document.title} <${origin}/dashboard/documents/${encodeURIComponent(document.id)}>`];
    return [];
  });
  for (const pull of pulls) references.push(`${pull.repository} #${pull.number} · ${pull.title} <${pull.url}>`);
  if (unavailable) references.push("Some GitHub references could not be verified.");
  return formatDecision({
    ...record, owner: record.owner?.name ?? null,
    participants: record.participants.map(p => p.user.name || "Unnamed member"),
    effectiveDate: record.effectiveDate?.toISOString().slice(0, 10),
    reviewDate: record.reviewDate?.toISOString().slice(0, 10),
    references: references.map(ref => ref.replace(/[\r\n]+/g, " ")),
    replacement: record.replacement ? `${origin}/dashboard/decisions?decision=${encodeURIComponent(record.replacement.replacementId)}` : undefined,
  });
}

export function markdownDownload(filename: string, body: BodyInit) {
  return new Response(body, { headers: {
    "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "private, no-store",
    "Content-Disposition": `attachment; filename="${filename}.md"`,
    "X-Content-Type-Options": "nosniff",
  } });
}
