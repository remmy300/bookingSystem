import { Prisma } from "@/generated/prisma/client";
import { allowedActions, isLockedByPolicy, RESULT, type StatusAction } from "@/lib/bookingStatus";
import { prisma } from "@/lib/prisma";
import { dayOfWeek, generateSlots, groupByLocalDate, localDate, paddedDates } from "@/lib/slots";

/** Domain errors. Route handlers translate these into HTTP status codes. */
export type BookingErrorCode =
  | "NOT_FOUND"
  | "CONFLICT" // someone else holds that time
  | "INVALID_SLOT" // outside working hours, on a day off, on a break, in the past...
  | "SELF_BOOKING"
  | "NOT_ACTIVE" // already cancelled
  | "PAST" // already started
  | "POLICY"; // inside the provider's cancellation notice window

export class BookingError extends Error {
  constructor(
    message: string,
    public readonly code: BookingErrorCode,
  ) {
    super(message);
    this.name = "BookingError";
  }
}

export const LEAD_MINUTES = 60;

export const MAX_ADVANCE_DAYS = 90;

/** Reminder emails go out this long before the start. */
export const REMINDER_HOURS = 24;
const withinReminderWindow = (startsAt: Date) =>
  startsAt.getTime() - Date.now() < REMINDER_HOURS * 3_600_000;

function policyError(providerName: string, hours: number) {
  return new BookingError(
    `Changes and cancellations close ${hours} hours before the appointment. Please contact ${providerName} directly.`,
    "POLICY",
  );
}

const ACTIVE_STATUSES = ["PENDING", "CONFIRMED"] as const;

type Db = Prisma.TransactionClient;
type ProviderCtx = {
  providerId: string;
  timeZone: string;
  durationMinutes: number;
};

/*  Availability    */

async function slotsForDates(
  db: Db | typeof prisma,
  ctx: ProviderCtx,
  dates: string[],
  excludeBookingId?: string,
): Promise<Record<string, Date[]>> {
  const result: Record<string, Date[]> = {};
  if (dates.length === 0) return result;

  const first = dates[0];
  const last = dates[dates.length - 1];
  // +-36h covers the widest timezone offset between the stored UTC instants and the local calendar day.
  const windowStart = new Date(
    new Date(`${first}T00:00:00Z`).getTime() - 36 * 3_600_000,
  );
  const windowEnd = new Date(
    new Date(`${last}T00:00:00Z`).getTime() + 60 * 3_600_000,
  );

  const [rows, timeOff, bookings] = await Promise.all([
    db.availability.findMany({ where: { providerId: ctx.providerId } }),
    db.timeOff.findMany({
      where: {
        providerId: ctx.providerId,
        startDate: { lte: new Date(`${last}T00:00:00Z`) },
        endDate: { gte: new Date(`${first}T00:00:00Z`) },
      },
    }),
    db.booking.findMany({
      where: {
        providerId: ctx.providerId,
        status: { in: [...ACTIVE_STATUSES] },
        startsAt: { lt: windowEnd },
        endsAt: { gt: windowStart },
        ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
      },
      select: { startsAt: true, endsAt: true },
    }),
  ]);

  const offRanges = timeOff.map((t) => ({
    from: t.startDate.toISOString().slice(0, 10),
    to: t.endDate.toISOString().slice(0, 10),
  }));

  const now = new Date(Date.now() + LEAD_MINUTES * 60_000);
  const lastBookable = localDate(
    new Date(Date.now() + MAX_ADVANCE_DAYS * 86_400_000),
    ctx.timeZone,
  );

  for (const date of dates) {
    const isOff = offRanges.some((r) => r.from <= date && date <= r.to);
    if (isOff || date > lastBookable) {
      result[date] = [];
      continue;
    }
    result[date] = generateSlots({
      date,
      rules: rows.filter((r) => r.dayOfWeek === dayOfWeek(date)),
      bookings,
      durationMinutes: ctx.durationMinutes,
      now,
      timeZone: ctx.timeZone,
    });
  }
  return result;
}

/**
 * Open slots for a month, as ISO instants grouped by calendar day.
 * By default the days are the provider's. Pass `viewerTimeZone` to get the days as the viewer sees them,
 * which can differ: a late slot for the provider is already "tomorrow" for someone further east.
 * Public data: no customer info.
 */
export async function getMonthAvailability(
  serviceId: string,
  month: string,
  excludeBookingId?: string,
  viewerTimeZone?: string,
) {
  const service = await prisma.service.findUnique({
    where: { id: serviceId },
    include: { provider: { select: { timezone: true } } },
  });
  // A booking being rescheduled may belong to a service that has since been archived.
  if (!service || (!service.isActive && !excludeBookingId))
    throw new BookingError("Service not found", "NOT_FOUND");

  const timeZone = service.provider.timezone;
  const shownIn = viewerTimeZone ?? timeZone;
  // Zones are at most 26 hours apart, so look two provider-days past each end of the viewer's month.
  const dates = shownIn === timeZone ? paddedDates(month, 0) : paddedDates(month, 2);
  const bySlot = await slotsForDates(
    prisma,
    {
      providerId: service.providerId,
      timeZone,
      durationMinutes: service.durationMinutes,
    },
    dates,
    excludeBookingId,
  );

  const grouped = groupByLocalDate(Object.values(bySlot).flat(), shownIn, month);
  const days = Object.fromEntries(
    Object.entries(grouped).map(([date, slots]) => [date, slots.map((s) => s.toISOString())]),
  );
  return { timeZone, viewerTimeZone: shownIn, days };
}

/** Throws unless `startsAt` is one of the genuinely open slots. This is what stops forged requests. */
async function assertSlotOpen(
  db: Db,
  ctx: ProviderCtx,
  startsAt: Date,
  excludeBookingId?: string,
) {
  const date = localDate(startsAt, ctx.timeZone);
  const open =
    (await slotsForDates(db, ctx, [date], excludeBookingId))[date] ?? [];
  if (open.some((s) => s.getTime() === startsAt.getTime())) return;

  const endsAt = new Date(startsAt.getTime() + ctx.durationMinutes * 60_000);
  const clash = await db.booking.findFirst({
    where: {
      providerId: ctx.providerId,
      status: { in: [...ACTIVE_STATUSES] },
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
      ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
    },
    select: { id: true },
  });
  if (clash)
    throw new BookingError(
      "That time was just taken. Please choose another.",
      "CONFLICT",
    );
  throw new BookingError("That time isn't available.", "INVALID_SLOT");
}

/*  Booking lifecycle  */

function isOverlapViolation(error: unknown): boolean {
  // Serialization failure: two concurrent transactions touched the same rows.
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  )
    return true;

  const text =
    error instanceof Error
      ? `${error.message} ${JSON.stringify((error as { meta?: unknown }).meta ?? "")}`
      : "";
  return (
    text.toLowerCase().includes("booking_no_overlap") || text.includes("23P01")
  );
}

const bookingInclude = {
  service: { select: { name: true, currency: true, durationMinutes: true } },
  provider: { select: { name: true, timezone: true } },
} satisfies Prisma.BookingInclude;

/**

 *
 * Three layers stop double-booking:
 *  1. assertSlotOpen re-derives the open slots on the server and rejects anything that isn't one.
 *  2. The check and the insert run in one SERIALIZABLE transaction.
 *  3. The Postgres exclusion constraint "booking_no_overlap" is the final, unbypassable guarantee.
 * Whichever layer loses a race, the caller sees the same CONFLICT.
 */
export async function createBooking(
  customerId: string,
  input: { serviceId: string; startsAt: Date; notes?: string },
  opts: { confirmed?: boolean } = {},
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const service = await tx.service.findUnique({
          where: { id: input.serviceId },
          include: { provider: { select: { timezone: true } } },
        });
        if (!service || !service.isActive)
          throw new BookingError("Service not found", "NOT_FOUND");
        if (service.providerId === customerId)
          throw new BookingError(
            "You can't book your own service",
            "SELF_BOOKING",
          );

        await assertSlotOpen(
          tx,
          {
            providerId: service.providerId,
            timeZone: service.provider.timezone,
            durationMinutes: service.durationMinutes,
          },
          input.startsAt,
        );

        return tx.booking.create({
          data: {
            customerId,
            providerId: service.providerId,
            serviceId: service.id,
            startsAt: input.startsAt,
            endsAt: new Date(
              input.startsAt.getTime() + service.durationMinutes * 60_000,
            ),
            // The slot is held either way: PENDING also counts as taken.
            status: service.requiresApproval && !opts.confirmed ? "PENDING" : "CONFIRMED",
            reminderSentAt: withinReminderWindow(input.startsAt) ? new Date() : null,
            notes: input.notes,
            priceAtBooking: service.price,
          },
          include: bookingInclude,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof BookingError) throw error;
    if (isOverlapViolation(error))
      throw new BookingError(
        "That time was just taken. Please choose another.",
        "CONFLICT",
      );
    throw error;
  }
}

/** Move a booking to a new start time. Same checks as creating one, ignoring the booking itself. */
export async function rescheduleBooking(
  customerId: string,
  bookingId: string,
  newStartsAt: Date,
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const booking = await tx.booking.findUnique({
          where: { id: bookingId },
          include: {
            service: true,
            provider: { select: { timezone: true, name: true, cancellationHours: true } },
          },
        });
        if (!booking || booking.customerId !== customerId)
          throw new BookingError("Booking not found", "NOT_FOUND");
        if (booking.status !== "CONFIRMED" && booking.status !== "PENDING") {
          throw new BookingError(
            "This booking is no longer active",
            "NOT_ACTIVE",
          );
        }
        if (booking.startsAt <= new Date())
          throw new BookingError("This booking has already started", "PAST");
        const hours = booking.provider.cancellationHours;
        if (!allowedActions(booking, "customer", new Date(), hours).includes("reschedule"))
          throw policyError(booking.provider.name, hours);

        await assertSlotOpen(
          tx,
          {
            providerId: booking.providerId,
            timeZone: booking.provider.timezone,
            durationMinutes: booking.service.durationMinutes,
          },
          newStartsAt,
          booking.id,
        );

        return tx.booking.update({
          where: { id: booking.id },
          data: {
            // The provider approved the old time, not this one, so ask again.
            status: booking.service.requiresApproval ? "PENDING" : booking.status,
            reminderSentAt: withinReminderWindow(newStartsAt) ? new Date() : null,
            startsAt: newStartsAt,
            endsAt: new Date(
              newStartsAt.getTime() + booking.service.durationMinutes * 60_000,
            ),
          },
          include: bookingInclude,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof BookingError) throw error;
    if (isOverlapViolation(error))
      throw new BookingError(
        "That time was just taken. Please choose another.",
        "CONFLICT",
      );
    throw error;
  }
}

/**
 * Apply a status action, if the rules in bookingStatus.ts allow it for this person right now.
 * `admin` lets staff act on any booking, as if they were its provider.
 */
export async function changeBookingStatus(
  actorId: string,
  bookingId: string,
  action: StatusAction,
  opts: { admin?: boolean } = {},
) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { provider: { select: { name: true, cancellationHours: true } } },
  });
  const actor = opts.admin
    ? "provider"
    : booking?.providerId === actorId
      ? "provider"
      : booking?.customerId === actorId
        ? "customer"
        : null;
  // Someone else's booking looks exactly like a missing one.
  if (!booking || !actor)
    throw new BookingError("Booking not found", "NOT_FOUND");

  const now = new Date();
  const hours = booking.provider.cancellationHours;
  if (!allowedActions(booking, actor, now, hours).includes(action)) {
    if (booking.status === "CANCELLED")
      throw new BookingError("This booking is already cancelled", "NOT_ACTIVE");
    if (actor === "customer" && isLockedByPolicy(booking, now, hours))
      throw policyError(booking.provider.name, hours);
    if (action === "cancel" && booking.startsAt <= now)
      throw new BookingError("This booking has already started", "PAST");
    throw new BookingError("That change isn't allowed for this booking", "NOT_ACTIVE");
  }

  // Only update if the status is still what we just checked, so two people acting at once can't both win.
  const { count } = await prisma.booking.updateMany({
    where: { id: booking.id, status: booking.status },
    data: {
      status: RESULT[action],
      ...(action === "cancel" ? { cancelledAt: now } : {}),
      // Confirmed with the start already close: the confirmation email is the reminder.
      ...(action === "confirm" && withinReminderWindow(booking.startsAt) ? { reminderSentAt: now } : {}),
    },
  });
  if (count === 0)
    throw new BookingError("This booking just changed. Refresh and try again.", "NOT_ACTIVE");

  return prisma.booking.findUniqueOrThrow({
    where: { id: booking.id },
    include: bookingInclude,
  });
}

/** Cancel a booking. The customer (within the policy) or the provider it belongs to may do so. */
export function cancelBooking(actorId: string, bookingId: string, opts: { admin?: boolean } = {}) {
  return changeBookingStatus(actorId, bookingId, "cancel", opts);
}

export async function getBookingForCustomer(
  customerId: string,
  bookingId: string,
) {
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, customerId },
    include: { ...bookingInclude, service: true },
  });
  if (!booking) throw new BookingError("Booking not found", "NOT_FOUND");
  return booking;
}

const listInclude = {
  service: { select: { name: true, currency: true, durationMinutes: true } },
  provider: { select: { name: true, timezone: true, cancellationHours: true } },
  customer: { select: { name: true, email: true } },
} satisfies Prisma.BookingInclude;

/** Every provider's bookings that start in [from, to). For the admin calendar. */
export function listBookingsBetween(from: Date, to: Date) {
  return prisma.booking.findMany({
    where: { startsAt: { gte: from, lt: to } },
    orderBy: { startsAt: "asc" },
    include: listInclude,
  });
}

export function listCustomerBookings(customerId: string) {
  return prisma.booking.findMany({
    where: { customerId },
    orderBy: { startsAt: "asc" },
    include: listInclude,
  });
}

/** Bookings the customer still has coming up (confirmed or awaiting approval). For the nav badge. */
export function countUpcomingCustomerBookings(customerId: string) {
  return prisma.booking.count({
    where: { customerId, status: { in: ["CONFIRMED", "PENDING"] }, startsAt: { gte: new Date() } },
  });
}

export function listProviderBookings(providerId: string) {
  return prisma.booking.findMany({
    where: { providerId },
    orderBy: { startsAt: "asc" },
    include: listInclude,
  });
}
