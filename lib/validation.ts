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
