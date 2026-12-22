import { z } from "zod";

const ids = z.array(z.string());
const recoverySchema = z.object({
  version: z.number().int(), savedAt: z.number(),
  fields: z.object({
    title: z.string(), question: z.string(), context: z.string(), alternatives: z.string(),
    outcome: z.string(), rationale: z.string(), ownerId: z.string(), participants: ids,
    taskIds: ids, documentIds: ids, effectiveDate: z.string(), reviewDate: z.string(), replacementId: z.string(),
  }),
});
export type DraftFields = z.infer<typeof recoverySchema>["fields"];

export function clearRecovery(key: string) {
  try { sessionStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
}

export function readRecovery(key: string) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = recoverySchema.safeParse(JSON.parse(raw));
    if (parsed.success && Date.now() - parsed.data.savedAt < 86400000) return parsed.data;
    clearRecovery(key);
  } catch { /* Ignore invalid or inaccessible browser data. */ }
  return null;
}

export function storeRecovery(key: string, version: number, fields: DraftFields) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ version, savedAt: Date.now(), fields }));
    return true;
  } catch { return false; }
}
