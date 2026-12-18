import { CalendarClock, CalendarDays, Hourglass } from "lucide-react";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import AdminBookingButton from "@/components/AdminBookingForm";
import BookingList from "@/components/BookingList";
import MonthCalendar from "@/components/MonthCalendar";
import { Card, PageHeader, Skeleton } from "@/components/ui";
import { listBookableServices } from "@/lib/adminService";
import { requireAdmin } from "@/lib/auth";
import { listBookingsBetween } from "@/lib/bookingService";
import { toBookingItems } from "@/lib/bookingView";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { localDate } from "@/lib/slots";
import { monthSchema } from "@/schemas/booking";

export const metadata: Metadata = { title: "Admin" };

type Search = Promise<{ month?: string; date?: string }>;

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <div className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand">{icon}</div>
      <div>
        <p className="text-2xl font-semibold leading-none">{value}</p>
        <p className="mt-1 text-sm text-muted">{label}</p>
      </div>
    </Card>
  );
}

async function Admin({ searchParams }: { searchParams: Search }) {
  const [admin, query] = await Promise.all([requireAdmin(), searchParams]);
  const [profile, services] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: admin.id }, select: { timezone: true } }),
    listBookableServices(),
  ]);
  const tz = profile.timezone;

  const now = new Date();
  const today = localDate(now, tz);
  const parsedMonth = monthSchema.safeParse(query.month);
  const month = parsedMonth.success ? parsedMonth.data : today.slice(0, 7);
  const selected =
    query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) && query.date.startsWith(month)
      ? query.date
      : month === today.slice(0, 7)
        ? today
        : `${month}-01`;

  // Fetch a day either side of the month, then keep what falls inside it in the admin's timezone.
  const [y, m] = month.split("-").map(Number);
  const rows = await listBookingsBetween(
    new Date(Date.UTC(y, m - 1, 1) - 36 * 3_600_000),
    new Date(Date.UTC(y, m, 1) + 36 * 3_600_000),
  );
  const inMonth = rows.filter((b) => localDate(b.startsAt, tz).startsWith(month));

  const counts: Record<string, number> = {};
  for (const b of inMonth) {
    if (b.status === "CANCELLED") continue;
    const d = localDate(b.startsAt, tz);
    counts[d] = (counts[d] ?? 0) + 1;
  }

  const [awaiting, nextWeek] = await Promise.all([
    prisma.booking.count({ where: { status: "PENDING", startsAt: { gt: now } } }),
    prisma.booking.count({ where: { status: "CONFIRMED", startsAt: { gt: now, lte: new Date(now.getTime() + 7 * 86_400_000) } } }),
  ]);

  const dayRows = inMonth.filter((b) => localDate(b.startsAt, tz) === selected);

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon={<Hourglass className="size-5" />} label="Awaiting approval" value={awaiting} />
        <Stat icon={<CalendarClock className="size-5" />} label="Confirmed, next 7 days" value={nextWeek} />
        <Stat icon={<CalendarDays className="size-5" />} label="Bookings this month" value={Object.values(counts).reduce((a, b) => a + b, 0)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Card className="self-start p-5">
          <MonthCalendar month={month} selected={selected} today={today} counts={counts} />
        </Card>

        <section aria-labelledby="day">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="day" className="text-xl font-semibold">
              {selected === today ? "Today" : formatDate(`${selected}T12:00:00Z`, "UTC")}
              <span className="ml-2 text-base font-normal text-muted">{dayRows.length} {dayRows.length === 1 ? "booking" : "bookings"}</span>
            </h2>
            <AdminBookingButton
              services={services.map((s) => ({ id: s.id, name: s.name, providerName: s.provider.name }))}
              defaultDate={selected < today ? today : selected}
            />
          </div>
          <BookingList perspective="admin" showAll items={toBookingItems(dayRows, "admin", now)} />
        </section>
      </div>
    </div>
  );
}

export default function AdminPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <PageHeader title="Admin" description="Every provider's bookings in one place. Confirm, cancel or add bookings by hand." />
      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
            <Skeleton className="h-96" />
          </div>
        }
      >
        <Admin searchParams={searchParams} />
      </Suspense>
    </>
  );
}
