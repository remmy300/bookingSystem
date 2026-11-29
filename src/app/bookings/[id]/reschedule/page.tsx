import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import BookingFlow from "@/components/BookingFlow";
import { Skeleton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { BookingError, getBookingForCustomer } from "@/lib/bookingService";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Reschedule booking" };

async function Reschedule({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/bookings/${id}/reschedule`);

  const booking = await getBookingForCustomer(user.id, id).catch((e) => {
    if (e instanceof BookingError) return null;
    throw e;
  });
  if (!booking) notFound();

  // Only upcoming, active bookings can move.
  if ((booking.status !== "CONFIRMED" && booking.status !== "PENDING") || booking.startsAt <= new Date()) redirect("/bookings");

  const provider = await prisma.user.findUniqueOrThrow({ where: { id: booking.providerId }, select: { name: true, timezone: true } });

  return (
    <BookingFlow
      mode="reschedule"
      signedIn
      bookingId={booking.id}
      currentStartsAt={booking.startsAt.toISOString()}
      requiresApproval={booking.service.requiresApproval}
      timeZone={provider.timezone}
      service={{
        id: booking.service.id,
        name: booking.service.name,
        description: booking.service.description,
        durationMinutes: booking.service.durationMinutes,
        price: booking.priceAtBooking,
        currency: booking.service.currency,
        providerName: provider.name,
      }}
    />
  );
}

export default function ReschedulePage(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="grid gap-6 lg:grid-cols-[320px_1fr]"><Skeleton className="h-80" /><Skeleton className="h-[28rem]" /></div>}>
      <Reschedule params={props.params} />
    </Suspense>
  );
}
