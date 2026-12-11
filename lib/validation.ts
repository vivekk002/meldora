import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(3, "name must be at least 3 characters").max(20),
  email: z.string().email("invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long")
    .max(50),
  role: z.enum(["ADMIN", "MEMBER"]).optional(),
});

export const provisionUserSchema = z.object({
  role: z.enum(["ADMIN", "MEMBER"]),
});

export type RegisterInput = z.infer<typeof registerSchema>;

const taskFields = {
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().nullable().optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  dueDate: z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Invalid due date").nullable().optional(),
};

export const createTaskSchema = z.object(taskFields);
export const updateTaskSchema = createTaskSchema.partial();

export const updateDocumentSchema = z.object({
  title: z.string().max(500).optional(),
  content: z.string().max(2_000_000).optional(),
  expectedUpdatedAt: z.iso.datetime(),
});

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(500),
  workspaceId: z.string().min(1).max(128),
});
