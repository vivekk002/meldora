import { createDecisionSchema, type CreateDecisionInput } from "./decision-validation";

export type ImportedDecision = Pick<CreateDecisionInput, "title" | "question" | "context" | "alternatives" | "outcome" | "rationale" | "effectiveDate" | "reviewDate">;
export const maxImportCount = 25;
export const maxMarkdownBytes = 256 * 1024;

const sections = {
  question: "Question", context: "Context", alternatives: "Alternatives considered",
  outcome: "Decision", rationale: "Rationale",
};

function protectHeadings(value: string) {
  return value.replace(/^(\\*(?:##\s|# ADR:))/gim, "\\$1");
}

export function formatDecision(record: ImportedDecision & {
  status: string; owner: string | null; participants: string[]; references: string[]; replacement?: string;
}) {
  const lines = ["# ADR: " + (record.title || "Untitled draft").replace(/[\r\n]+/g, " "), "", "Status: " + record.status];
  if (record.effectiveDate) lines.push("Date: " + record.effectiveDate);
  if (record.reviewDate) lines.push("Review date: " + record.reviewDate);
  if (record.owner) lines.push("Decision owner: " + record.owner.replace(/[\r\n]+/g, " "));
  if (record.participants.length) lines.push("Participants: " + record.participants.join(", ").replace(/[\r\n]+/g, " "));
  for (const key of Object.keys(sections) as (keyof typeof sections)[]) {
    const value = record[key];
    if (!value?.length) continue;
    const body = Array.isArray(value) ? value.map(item => "- " + item.replace(/\n/g, "\n  ")).join("\n") : value;
    lines.push("", "## " + sections[key], "", protectHeadings(body));
  }
  if (record.references.length) lines.push("", "## Related work", "", ...record.references.map(ref => "- " + ref));
  if (record.replacement) lines.push("", "## Superseded by", "", record.replacement);
  return lines.join("\n") + "\n";
}

export function parseMarkdownFile(source: string) {
  const content = source.trim().replace(/\r\n?/g, "\n");
  if (!content.startsWith("<!-- Meldora decision log -->")) return [parseDecisionMarkdown(content)];
  const records = content.split(/\n---\n\n(?=# ADR: )/).slice(1);
  if (!records.length || records.length > maxImportCount) throw new Error("Select a project log with 1 to 25 decisions.");
  return records.map(parseDecisionMarkdown);
}

// Import only text and calendar dates. Project identities and status never come from a file.
export function parseDecisionMarkdown(source: string): ImportedDecision {
  if (source.includes("\0")) throw new Error("Choose a UTF-8 Markdown file.");
  const [heading, ...lines] = source.trim().replace(/\r\n?/g, "\n").split("\n");
  if (source.startsWith("<!-- Meldora decision log -->") || lines.some(line => /^# ADR:/i.test(line))) {
    throw new Error("Import one decision per Markdown file. Use Export Markdown on an individual decision.");
  }
  const title = /^#\s+(.*)$/.exec(heading)?.[1].replace(/^ADR\s*:\s*/i, "").trim();
  if (!title) throw new Error("Start the file with a title such as # ADR: Choose a database.");
  const result: ImportedDecision = { title };
  const blocks: { name: string; body: string[] }[] = [{ name: "", body: [] }];
  for (const line of lines) {
    const header = /^##\s+(.+)/.exec(line);
    if (header) blocks.push({ name: header[1].trim(), body: [] });
    else blocks[blocks.length - 1].body.push(line.replace(/^\\(\\*(?:##\s|# ADR:))/i, "$1"));
  }
  const context: string[] = [];
  for (const { name, body } of blocks) {
    if (!name) {
      for (const line of body) {
        const date = /^(date|effective date|review date):\s*(.+)$/i.exec(line);
        if (date) result[date[1].toLowerCase() === "review date" ? "reviewDate" : "effectiveDate"] = date[2].trim();
        else if (!/^(status|decision owner|owner|participants):/i.test(line)) context.push(line);
      }
      continue;
    }
    const text = body.join("\n").trim();
    if (!text) continue;
    const label = name.toLowerCase();
    if (["related work", "superseded by", "status"].includes(label)) continue;
    if (label === "alternatives" || label === "alternatives considered" || label === "options") {
      const entries = text.split(/\n(?=(?:[-*+]|\d+\.)\s)/).map(item => item.replace(/^(?:[-*+]|\d+\.)\s+/, "").replace(/\n  /g, "\n").trim());
      result.alternatives = [...(result.alternatives ?? []), ...entries];
    } else if (["decision", "outcome", "question", "rationale"].includes(label)) {
      const key = label === "question" || label === "rationale" ? label : "outcome";
      result[key] = [result[key], text].filter(Boolean).join("\n\n");
    } else {
      context.push("", label === "context" ? text : "## " + name + "\n\n" + text);
    }
  }
  result.context = context.join("\n").trim() || null;
  const parsed = createDecisionSchema.safeParse(result);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error("Check " + issue.path.join(".") + " in the file. Use YYYY-MM-DD for dates. " + issue.message);
  }
  return parsed.data;
}
