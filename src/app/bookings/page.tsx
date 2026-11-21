import type { Metadata } from "next";
import { Suspense } from "react";
import BookingList from "@/components/BookingList";
import { PageHeader, Skeleton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { toBookingItems } from "@/lib/bookingView";
import { listCustomerBookings } from "@/lib/bookingService";

export const metadata: Metadata = { title: "My bookings" };

async function MyBookings() {
  const user = await requireUser("/bookings");
  const rows = await listCustomerBookings(user.id);
  return <BookingList perspective="customer" items={toBookingItems(rows, "customer", new Date())} />;
}

export default function BookingsPage() {
  return (
    <>
      <PageHeader title="My bookings" description="View, reschedule or cancel your appointments." />
      <Suspense fallback={<div className="space-y-3"><Skeleton className="h-10 w-72" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}>
        <MyBookings />
      </Suspense>
    </>
  );
}
