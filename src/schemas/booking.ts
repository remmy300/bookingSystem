import { z } from "zod";

// Require a real ISO-8601 string with an offset (e.g. ...Z) so there is no timezone ambiguity.
const isoDateTime = z.iso
  .datetime({ offset: true, message: "Use an ISO-8601 date-time, e.g. 2026-11-20T10:00:00Z" })
  .transform((s) => new Date(s));

export const createBookingSchema = z.object({
  serviceId: z.string().min(1, "serviceId is required"),
  startsAt: isoDateTime,
  notes: z.string().trim().max(500, "Notes are limited to 500 characters").optional(),
});

export const rescheduleSchema = z.object({ startsAt: isoDateTime });

// Cancelling has its own DELETE endpoint.
export const statusSchema = z.object({ action: z.enum(["confirm", "complete", "no_show"]) });

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "month must look like 2026-11");

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
