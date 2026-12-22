import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}, "Invalid date").nullable().optional();
const id = z.string().trim().min(1).max(128);
export const decisionLinkSchema = z.object({ type: z.enum(["EXPLAINS_TASK", "DOCUMENTED_IN"]), targetId: id }).strict();
const fields = {
  title: z.string().trim().max(200).optional(),
  context: optionalText(20000), question: optionalText(4000),
  alternatives: z.array(z.string().trim().min(1).max(4000)).max(30).optional(),
  outcome: optionalText(10000), rationale: optionalText(20000),
  ownerId: id.nullable().optional(), participantIds: z.array(id).max(100).refine((ids) => new Set(ids).size === ids.length, "Participants must be unique").optional(),
  effectiveDate: date, reviewDate: date,
  links: z.array(decisionLinkSchema).max(100).refine((links) => new Set(links.map((link) => `${link.type}:${link.targetId}`)).size === links.length, "Links must be unique").optional(),
};
export const createDecisionSchema = z.object(fields).strict();
export const updateDecisionSchema = z.object({ ...fields, reviewed: z.literal(true).optional(), status: z.enum(["DRAFT", "DECIDED", "SUPERSEDED"]).optional(), replacementId: id.optional(), expectedVersion: z.number().int().nonnegative() }).strict();
export type CreateDecisionInput = z.infer<typeof createDecisionSchema>;
export type UpdateDecisionInput = z.infer<typeof updateDecisionSchema>;
