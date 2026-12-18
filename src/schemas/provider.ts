import { z } from "zod";
import { NOTICE_HOURS_OPTIONS } from "@/lib/bookingStatus";
import { isValidTimeZone } from "@/lib/timezone";

export const CURRENCIES = ["KES", "USD", "EUR", "GBP"] as const;

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  description: z
    .string()
    .trim()
    .max(500, "Keep the description under 500 characters")
    .optional()
    .transform((v) => (v === undefined ? undefined : v || null)),
  durationMinutes: z.coerce
    .number()
    .int("Whole minutes only")
    .min(15, "Minimum duration is 15 minutes")
    .max(480, "Maximum duration is 8 hours")
    .refine((n) => n % 5 === 0, "Use a multiple of 5 minutes"),
  price: z.coerce.number().int("Whole amounts only").min(0, "Price can't be negative").max(10_000_000),
  currency: z.enum(CURRENCIES).default("KES"),
  requiresApproval: z.boolean().optional(),
});

export const servicePatchSchema = serviceSchema.partial().extend({ isActive: z.boolean().optional() });

export type ServiceInput = z.infer<typeof serviceSchema>;

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm");

export const daySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    isOpen: z.boolean(),
    start: hhmm,
    end: hhmm,
    breakStart: hhmm.nullable(),
    breakEnd: hhmm.nullable(),
  })
  .superRefine((d, ctx) => {
    if (!d.isOpen) return;
    if (d.start >= d.end) ctx.addIssue({ code: "custom", path: ["end"], message: "Closing time must be after opening time" });
    const hasBreak = d.breakStart !== null || d.breakEnd !== null;
    if (hasBreak) {
      if (!d.breakStart || !d.breakEnd || d.breakStart >= d.breakEnd) {
        ctx.addIssue({ code: "custom", path: ["breakEnd"], message: "Break must end after it starts" });
      } else if (d.breakStart <= d.start || d.breakEnd >= d.end) {
        ctx.addIssue({ code: "custom", path: ["breakStart"], message: "Break must sit inside working hours" });
      }
    }
  });

export const scheduleSchema = z.object({
  timezone: z.string().refine(isValidTimeZone, "Unknown timezone"),
  week: z
    .array(daySchema)
    .length(7)
    .refine((w) => new Set(w.map((d) => d.dayOfWeek)).size === 7, "Each weekday must appear once"),
});

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((s) => !Number.isNaN(Date.parse(s)), "Invalid date");

export const timeOffSchema = z
  .object({
    startDate: isoDate,
    endDate: isoDate,
    reason: z
      .string()
      .trim()
      .max(100)
      .optional()
      .transform((v) => v || undefined),
  })
  .refine((v) => v.endDate >= v.startDate, { path: ["endDate"], message: "End date can't be before the start date" });

export const policySchema = z.object({
  cancellationHours: z
    .number()
    .int()
    .refine((h) => (NOTICE_HOURS_OPTIONS as readonly number[]).includes(h), "Choose one of the listed options"),
});

export type TimeOffInput = z.infer<typeof timeOffSchema>;
