import { z } from "zod";
import { DEFAULT_TIMEZONE, isValidTimeZone } from "@/lib/timezone";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  // Self-service roles only. ADMIN can never be requested through sign-up.
  role: z.enum(["CUSTOMER", "PROVIDER"]).default("CUSTOMER"),
  timezone: z
    .string()
    .refine(isValidTimeZone, "Unknown timezone")
    .default(DEFAULT_TIMEZONE),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});
