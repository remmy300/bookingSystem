import { CalendarClock, CalendarDays, CheckCircle2, Circle, Hourglass, Scissors } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import BookingList from "@/components/BookingList";
import { Card, PageHeader, Skeleton, buttonClass } from "@/components/ui";
import { requireProvider } from "@/lib/auth";
import { toBookingItems } from "@/lib/bookingView";
import { listProviderBookings } from "@/lib/bookingService";
import { prisma } from "@/lib/prisma";
import { localDate } from "@/lib/slots";

export const metadata: Metadata = { title: "Dashboard" };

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

function Step({ done, title, text, href, cta }: { done: boolean; title: string; text: string; href: string; cta: string }) {
  return (
    <li className="flex items-start gap-3">
      {done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden /> : <Circle className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />}
      <div className="flex-1">
        <p className={done ? "font-medium text-muted line-through" : "font-medium"}>{title}</p>
        {!done && <p className="text-sm text-muted">{text}</p>}
      </div>
      {!done && <Link href={href} className={buttonClass({ size: "sm" })}>{cta}</Link>}
    </li>
  );
}

async function Dashboard() {
  const user = await requireProvider();
  const [profile, rows, activeServices, openDays] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { timezone: true } }),
    listProviderBookings(user.id),
    prisma.service.count({ where: { providerId: user.id, isActive: true } }),
    prisma.availability.findMany({ where: { providerId: user.id }, distinct: ["dayOfWeek"], select: { dayOfWeek: true } }),
  ]);

  const now = new Date();
  const today = localDate(now, profile.timezone);
  const weekAhead = new Date(now.getTime() + 7 * 86_400_000);
  const upcoming = rows.filter((b) => b.endsAt > now);
  const live = upcoming.filter((b) => b.status === "CONFIRMED");
  const pendingCount = upcoming.filter((b) => b.status === "PENDING" && b.startsAt > now).length;

  const todayCount = live.filter((b) => localDate(b.startsAt, profile.timezone) === today).length;
  const weekCount = live.filter((b) => b.startsAt < weekAhead).length;
  const setupDone = activeServices > 0 && openDays.length > 0;

  return (
    <div className="space-y-10">
      {!setupDone && (
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold">Get ready for your first booking</h2>
          <ul className="space-y-4">
            <Step done={activeServices > 0} title="Add a service" text="Customers book what you list: name, duration and price." href="/provider/services" cta="Add service" />
            <Step done={openDays.length > 0} title="Set your working hours" text="Choose the days and times you're available." href="/provider/availability" cta="Set hours" />
          </ul>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={<Hourglass className="size-5" />} label="Awaiting your approval" value={pendingCount} />
        <Stat icon={<CalendarDays className="size-5" />} label="Appointments today" value={todayCount} />
        <Stat icon={<CalendarClock className="size-5" />} label="Next 7 days" value={weekCount} />
        <Stat icon={<Scissors className="size-5" />} label="Live services" value={activeServices} />
      </div>

      <section aria-labelledby="appts">
        <h2 id="appts" className="mb-4 text-xl font-semibold">Appointments</h2>
        <BookingList perspective="provider" items={toBookingItems(rows, "provider", now)} />
      </section>
    </div>
  );
}

export default function ProviderPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Your appointments and setup at a glance." />
      <Suspense fallback={<div className="space-y-4"><div className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div><Skeleton className="h-64" /></div>}>
        <Dashboard />
      </Suspense>
    </>
  );
}
