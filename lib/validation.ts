import { z } from "zod";
import { TASK_DESCRIPTION_MAX_LENGTH, TASK_TITLE_MAX_LENGTH } from "./task-limits";

// Both Meldora Clerk instances require this minimum for new passwords.
export const newPasswordMinimum = 15;
export const newPasswordSchema = z.string().min(newPasswordMinimum, `Password must be at least ${newPasswordMinimum} characters long`);

export const registerSchema = z.object({
  name: z.string().min(3, "name must be at least 3 characters").max(20),
  email: z.string().email("invalid email address"),
  password: newPasswordSchema,
  role: z.enum(["ADMIN", "MEMBER"]).optional(),
});

export const provisionUserSchema = z.object({
  purpose: z.enum(["login", "signup", "sync"]).default("sync"),
  role: z.enum(["ADMIN", "MEMBER"]),
});

export type RegisterInput = z.infer<typeof registerSchema>;

const taskFields = {
  assigneeIds: z.array(z.string().min(1).max(128)).max(50).refine(ids => new Set(ids).size === ids.length, "Duplicate assignee").optional(),
  title: z.string().trim().min(1, "Title is required").max(TASK_TITLE_MAX_LENGTH, `Title must be ${TASK_TITLE_MAX_LENGTH} characters or fewer`),
  description: z.string().max(TASK_DESCRIPTION_MAX_LENGTH, `Description must be ${TASK_DESCRIPTION_MAX_LENGTH} characters or fewer`).nullable().optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  dueDate: z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Invalid due date").nullable().optional(),
};

export const createTaskSchema = z.object(taskFields);
export const updateTaskSchema = createTaskSchema.partial().extend({
  expectedVersion: z.number().int().nonnegative(),
}).refine((input) => Object.keys(input).some((field) => field !== "expectedVersion"), "No task changes supplied");

export const updateDocumentSchema = z.object({
  title: z.string().max(500).optional(),
  content: z.string().max(2_000_000).optional(),
  expectedUpdatedAt: z.iso.datetime(),
});

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(500),
  workspaceId: z.string().min(1).max(128),
});
