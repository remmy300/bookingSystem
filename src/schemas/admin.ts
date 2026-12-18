import { z } from "zod";

/** A booking an admin creates by hand, for example a phone call or a walk-in. */
export const adminBookingSchema = z.object({
  serviceId: z.string().min(1, "Choose a service"),
  startsAt: z.iso.datetime({ offset: true, message: "Choose a time" }).transform((s) => new Date(s)),
  customerName: z.string().trim().min(2, "Enter the customer's name").max(80),
  customerEmail: z.string().trim().toLowerCase().email("Enter a valid email"),
  notes: z
    .string()
    .trim()
    .max(500, "Notes are limited to 500 characters")
    .optional()
    .transform((v) => v || undefined),
});

export type AdminBookingInput = z.output<typeof adminBookingSchema>;
