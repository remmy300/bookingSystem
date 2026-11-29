import type { BookingItem } from "@/components/BookingList";
import type { listCustomerBookings } from "@/lib/bookingService";
import { allowedActions } from "@/lib/bookingStatus";

type Row = Awaited<ReturnType<typeof listCustomerBookings>>[number];

export function toBookingItems(
  rows: Row[],
  perspective: "customer" | "provider",
  now: Date,
): BookingItem[] {
  return rows.map((b) => ({
    id: b.id,
    startsAt: b.startsAt.toISOString(),
    endsAt: b.endsAt.toISOString(),
    status: b.status,
    // Decided on the server, so the buttons shown always match what the API will accept.
    actions: allowedActions(b, perspective, now),
    bucket:
      b.status === "CANCELLED"
        ? "cancelled"
        : b.endsAt <= now || b.status === "COMPLETED" || b.status === "NO_SHOW"
          ? "past"
          : "upcoming",
    serviceName: b.service.name,
    otherName: perspective === "customer" ? b.provider.name : b.customer.name,
    otherEmail: perspective === "provider" ? b.customer.email : undefined,
    timeZone: b.provider.timezone,
    price: b.priceAtBooking,
    currency: b.service.currency,
    notes: b.notes,
  }));
}
