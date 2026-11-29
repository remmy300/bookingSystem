/**
 * The booking lifecycle, in one place. Pure functions (no database, no React) so the server and the
 * UI follow the same rules and they can be unit-tested.
 *
 *   PENDING ──confirm──► CONFIRMED ──(after it starts)──► COMPLETED  ⇄  NO_SHOW
 *      │                     │
 *      └──────cancel─────────┴──► CANCELLED
 */
import type { BookingStatus } from "@/generated/prisma/enums";

export type Actor = "customer" | "provider";
export type StatusAction = "confirm" | "cancel" | "complete" | "no_show";

/** The status each action leads to. */
export const RESULT: Record<StatusAction, BookingStatus> = {
  confirm: "CONFIRMED",
  cancel: "CANCELLED",
  complete: "COMPLETED",
  no_show: "NO_SHOW",
};

/** What `actor` may do to a booking right now. Anything not listed here is refused. */
export function allowedActions(
  booking: { status: BookingStatus; startsAt: Date },
  actor: Actor,
  now: Date = new Date(),
): StatusAction[] {
  const started = booking.startsAt <= now;
  const provider = actor === "provider";

  switch (booking.status) {
    case "PENDING":
      // A request nobody answered before its start time has simply expired.
      if (started) return [];
      return provider ? ["confirm", "cancel"] : ["cancel"];
    case "CONFIRMED":
      if (!started) return ["cancel"];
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
