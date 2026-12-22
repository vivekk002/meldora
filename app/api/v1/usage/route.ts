import { auth } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { z } from "zod";
import { readBoundedJson } from "@/lib/bounded-json";

// Only fixed categories can reach application logs. Never accept a URL, record ID or free text.
const usage = z.discriminatedUnion("event", [
  z.object({ event: z.literal("first_project_access"), props: z.object({}).strict() }).strict(),
  z.object({ event: z.literal("workspace_created"), props: z.object({}).strict() }).strict(),
  z.object({ event: z.literal("template_opened"), props: z.object({}).strict() }).strict(),
  z.object({ event: z.literal("invite_accepted"), props: z.object({}).strict() }).strict(),
  z.object({ event: z.literal("signup_completed"), props: z.object({ role: z.enum(["ADMIN", "MEMBER"]) }).strict() }).strict(),
  z.object({ event: z.literal("linked_decision_opened"), props: z.object({ reader: z.enum(["creator", "teammate"]) }).strict() }).strict(),
  z.object({ event: z.literal("weekly_decision_use"), props: z.object({ visit: z.enum(["first", "consecutive", "returning"]) }).strict() }).strict(),
  z.object({ event: z.literal("activation_milestone"), props: z.object({ kind: z.enum(["decision", "task", "document", "github_pr"]) }).strict() }).strict(),
]);

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") !== "same-origin" || request.headers.get("content-type") !== "application/json") {
    return new Response(null, { status: 403 });
  }
  const size = Number(request.headers.get("content-length"));
  if (!Number.isInteger(size) || size < 1 || size > 256) return new Response(null, { status: 413 });
  if (!(await auth())?.user.id) return new Response(null, { status: 401 });
  const body = await readBoundedJson(request, 256);
  if ("error" in body) return new Response(null, { status: body.error === "too_large" ? 413 : 400 });
  const parsed = usage.safeParse(body.value);
  if (!parsed.success) return new Response(null, { status: 400 });
  logger.info("Product usage", parsed.data);
  return new Response(null, { status: 204 });
}
