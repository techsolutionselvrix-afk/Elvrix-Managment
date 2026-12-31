import { z } from "zod";
export const passwordSchema = z
  .object({
    password: z.string().min(10, "Use at least 10 characters."),
    again: z.string(),
  })
  .refine((f) => f.password === f.again, {
    path: ["again"],
    message: "Passwords must match.",
  });
