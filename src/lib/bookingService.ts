import { Prisma } from "@/generated/prisma/client";
import { allowedActions, RESULT, type StatusAction } from "@/lib/bookingStatus";
import { prisma } from "@/lib/prisma";
import { datesInMonth, dayOfWeek, generateSlots, localDate } from "@/lib/slots";

/** Domain errors. Route handlers translate these into HTTP status codes. */
export type BookingErrorCode =
  | "NOT_FOUND"
  | "CONFLICT" // someone else holds that time
  | "INVALID_SLOT" // outside working hours, on a day off, on a break, in the past...
  | "SELF_BOOKING"
  | "NOT_ACTIVE" // already cancelled
  | "PAST"; // already started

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

/** Open slots for a whole month, as ISO strings keyed by local date. Public data: no customer info. */
export async function getMonthAvailability(
  serviceId: string,
  month: string,
  excludeBookingId?: string,
) {
  const service = await prisma.service.findUnique({
    where: { id: serviceId },
    include: { provider: { select: { timezone: true } } },
  });
  // A booking being rescheduled may belong to a service that has since been archived.
  if (!service || (!service.isActive && !excludeBookingId))
    throw new BookingError("Service not found", "NOT_FOUND");

  const timeZone = service.provider.timezone;
  const bySlot = await slotsForDates(
    prisma,
    {
      providerId: service.providerId,
      timeZone,
      durationMinutes: service.durationMinutes,
    },
    datesInMonth(month),
    excludeBookingId,
  );

  const days: Record<string, string[]> = {};
  for (const [date, slots] of Object.entries(bySlot)) {
    if (slots.length) days[date] = slots.map((s) => s.toISOString());
  }
  return { timeZone, days };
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
            status: service.requiresApproval ? "PENDING" : "CONFIRMED",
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
          include: { service: true, provider: { select: { timezone: true } } },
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

/** Apply a status action, if the rules in bookingStatus.ts allow it for this person right now. */
export async function changeBookingStatus(
  actorId: string,
  bookingId: string,
  action: StatusAction,
) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  const actor =
    booking?.providerId === actorId
      ? "provider"
      : booking?.customerId === actorId
        ? "customer"
        : null;
  // Someone else's booking looks exactly like a missing one.
  if (!booking || !actor)
    throw new BookingError("Booking not found", "NOT_FOUND");

  const now = new Date();
  if (!allowedActions(booking, actor, now).includes(action)) {
    if (booking.status === "CANCELLED")
      throw new BookingError("This booking is already cancelled", "NOT_ACTIVE");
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
    },
  });
  if (count === 0)
    throw new BookingError("This booking just changed. Refresh and try again.", "NOT_ACTIVE");

  return prisma.booking.findUniqueOrThrow({
    where: { id: booking.id },
    include: bookingInclude,
  });
}

/** Cancel a booking. The customer or the provider it belongs to may do so, until it starts. */
export function cancelBooking(actorId: string, bookingId: string) {
  return changeBookingStatus(actorId, bookingId, "cancel");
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
  provider: { select: { name: true, timezone: true } },
  customer: { select: { name: true, email: true } },
} satisfies Prisma.BookingInclude;

export function listCustomerBookings(customerId: string) {
  return prisma.booking.findMany({
    where: { customerId },
    orderBy: { startsAt: "asc" },
    include: listInclude,
  });
}

export function listProviderBookings(providerId: string) {
  return prisma.booking.findMany({
    where: { providerId },
    orderBy: { startsAt: "asc" },
    include: listInclude,
  });
}
