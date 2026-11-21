import type { BookingItem } from "@/components/BookingList";
import type { listCustomerBookings } from "@/lib/bookingService";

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
    bucket:
      b.status === "CANCELLED"
        ? "cancelled"
        : b.endsAt <= now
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
