/**
 * The booking lifecycle, in one place. Pure functions (no database, no React) so the server and the
 * UI follow the same rules and they can be unit-tested.
 *
 *   PENDING ──confirm──► CONFIRMED ──(after it starts)──► COMPLETED  ⇄  NO_SHOW
 *      │                     │
 *      └──────cancel─────────┴──► CANCELLED
 *
 * Cancellation policy: a customer can't cancel or move a CONFIRMED booking once it is closer than the
 * provider's notice window. Providers and admins are never blocked, and unanswered requests (PENDING)
 * can always be withdrawn.
 */
import type { BookingStatus } from "@/generated/prisma/enums";

export type Actor = "customer" | "provider";
export type StatusAction = "confirm" | "cancel" | "complete" | "no_show";
/** `reschedule` is a customer action with its own endpoint, because it changes the time rather than the status. */
export type Action = StatusAction | "reschedule";

/** The status each status action leads to. */
export const RESULT: Record<StatusAction, BookingStatus> = {
  confirm: "CONFIRMED",
  cancel: "CANCELLED",
  complete: "COMPLETED",
  no_show: "NO_SHOW",
};

/** Choices offered to providers for the notice window; 0 means "cancel any time before it starts". */
export const NOTICE_HOURS_OPTIONS = [0, 2, 6, 12, 24, 48, 72] as const;

type Booking = { status: BookingStatus; startsAt: Date };

/** True when a customer is blocked purely by the notice window (the booking is otherwise still open). */
export function isLockedByPolicy(booking: Booking, now: Date, noticeHours: number): boolean {
  return (
    booking.status === "CONFIRMED" &&
    noticeHours > 0 &&
    booking.startsAt > now &&
    booking.startsAt.getTime() - now.getTime() < noticeHours * 3_600_000
  );
}

/** What `actor` may do to a booking right now. Anything not listed here is refused. */
export function allowedActions(
  booking: Booking,
  actor: Actor,
  now: Date = new Date(),
  noticeHours = 0,
): Action[] {
  const started = booking.startsAt <= now;
  const provider = actor === "provider";

  switch (booking.status) {
    case "PENDING":
      // A request nobody answered before its start time has simply expired.
      if (started) return [];
      return provider ? ["confirm", "cancel"] : ["cancel", "reschedule"];
    case "CONFIRMED":
      if (!started) {
        if (provider) return ["cancel"];
        return isLockedByPolicy(booking, now, noticeHours) ? [] : ["cancel", "reschedule"];
      }
      return provider ? ["complete", "no_show"] : [];
    // The provider can correct a mis-click.
    case "COMPLETED":
      return provider ? ["no_show"] : [];
    case "NO_SHOW":
      return provider ? ["complete"] : [];
    case "CANCELLED":
      return [];
  }
}
