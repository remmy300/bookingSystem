import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import ActionQueue from "@/components/ActionQueue";
import AdminBookingButton from "@/components/AdminBookingForm";
import { Card, Skeleton, cn } from "@/components/ui";
import { listBookableServices } from "@/lib/adminService";
import { requireAdmin } from "@/lib/auth";
import { listBookingsBetween } from "@/lib/bookingService";
import { toBookingItems } from "@/lib/bookingView";
import { formatDate, formatTime, timeZoneLabel } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { localDate } from "@/lib/slots";

export const metadata: Metadata = { title: "Schedule" };

type Search = Promise<{ date?: string }>;

const DAY_MS = 86_400_000;
const shiftDay = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

function Stat({ label, value, note, tone }: { label: string; value: number; note: string; tone?: string }) {
  return (
    <Card className="p-4 shadow-none">
      <p className="text-sm text-muted">{label}</p>
      <p className={cn("mt-1 text-4xl font-semibold leading-none", tone)}>{value}</p>
      <p className="mt-2 text-xs text-muted">{note}</p>
    </Card>
  );
}

// Booking cell colours by status. Cancelled bookings never reach the grid.
const CELL: Record<string, string> = {
  CONFIRMED: "bg-success-soft text-success",
  PENDING: "bg-warning-soft text-warning",
  NO_SHOW: "bg-danger-soft text-danger",
  COMPLETED: "bg-brand-soft text-brand",
};
const STATUS_LABEL: Record<string, string> = { CONFIRMED: "Confirmed", PENDING: "Pending", NO_SHOW: "No-show", COMPLETED: "Completed" };

function DayNav({ selected, today }: { selected: string; today: string }) {
  const link = "rounded-lg border border-line p-1.5 text-muted hover:text-fg";
  return (
    <nav aria-label="Change day" className="flex items-center gap-1">
      <Link href={`/admin?date=${shiftDay(selected, -1)}`} aria-label="Previous day" className={link}>
        <ChevronLeft className="size-4" aria-hidden />
      </Link>
      <Link href="/admin" aria-current={selected === today ? "date" : undefined} className={cn("rounded-lg border px-3 py-1 text-xs font-semibold", selected === today ? "border-line bg-surface text-brand shadow-sm" : "border-line text-muted hover:text-fg")}>
        Today
      </Link>
      <Link href={`/admin?date=${shiftDay(selected, 1)}`} aria-label="Next day" className={link}>
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    </nav>
  );
}

async function Schedule({ searchParams }: { searchParams: Search }) {
  const [admin, query] = await Promise.all([requireAdmin(), searchParams]);
  const [profile, services] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: admin.id }, select: { timezone: true } }),
    listBookableServices(),
  ]);
  const tz = profile.timezone;

  const now = new Date();
  const today = localDate(now, tz);
  const selected = query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) && !Number.isNaN(Date.parse(query.date)) ? query.date : today;

  // Fetch a day and a half either side, then keep what falls on the chosen day in the admin's timezone.
  const dayStart = Date.parse(`${selected}T00:00:00Z`);
  const rows = (await listBookingsBetween(new Date(dayStart - 36 * 3_600_000), new Date(dayStart + DAY_MS + 36 * 3_600_000))).filter(
    (b) => localDate(b.startsAt, tz) === selected,
  );
  const live = rows.filter((b) => b.status !== "CANCELLED");

  // Columns: everyone who can be booked, plus anyone with a booking that day.
  const providers = new Map<string, string>();
  for (const s of services) providers.set(s.provider.id, s.provider.name);
  for (const b of live) providers.set(b.providerId, b.provider.name);
  const columns = [...providers].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));

  const times = [...new Set(live.map((b) => formatTime(b.startsAt, tz)))].sort();
  const cell = new Map(live.map((b) => [`${b.providerId}|${formatTime(b.startsAt, tz)}`, b]));

  const count = (status: string) => live.filter((b) => b.status === status).length;
  const noShows = count("NO_SHOW");
  const rate = live.length ? ((noShows / live.length) * 100).toFixed(1) : "0";
  const activeProviders = new Set(live.map((b) => b.providerId)).size;

  const queue = toBookingItems(
    live.filter((b) => b.status === "PENDING" || b.status === "CONFIRMED"),
    "admin",
    now,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{selected === today ? "Today’s schedule" : "Schedule"}</h1>
          <span className="rounded-full border border-line bg-brand-soft px-3 py-1 font-mono text-xs text-muted">
            {formatDate(`${selected}T12:00:00Z`, "UTC", "short")} · {timeZoneLabel(tz, now)}
          </span>
        </div>
        <AdminBookingButton
          services={services.map((s) => ({ id: s.id, name: s.name, providerName: s.provider.name }))}
          defaultDate={selected < today ? today : selected}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={selected === today ? "Today’s bookings" : "Bookings"} value={live.length} note={`Across ${activeProviders} ${activeProviders === 1 ? "provider" : "providers"}`} />
        <Stat label="Confirmed" value={count("CONFIRMED")} note="Booked and ready" tone="text-success" />
        <Stat label="Pending" value={count("PENDING")} note="Awaiting confirmation" tone="text-warning" />
        <Stat label="No-shows" value={noShows} note={`${rate}% rate`} tone="text-danger" />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
        <section aria-labelledby="calendar" className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-line bg-brand-soft px-4 py-3">
            <h2 id="calendar" className="font-semibold">Provider calendar</h2>
            <DayNav selected={selected} today={today} />
          </div>
          {columns.length === 0 || times.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-muted">
              {columns.length === 0 ? "No providers have listed a service yet." : "No bookings on this day."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-brand-soft text-left">
                    <th scope="col" className="w-20 px-3 py-2 font-mono text-xs font-medium text-muted">Time</th>
                    {columns.map((c) => (
                      <th key={c.id} scope="col" className="border-l border-line px-3 py-2 font-medium">{c.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {times.map((t) => (
                    <tr key={t} className="border-b border-line last:border-b-0">
                      <th scope="row" className="px-3 py-2 text-left align-top font-mono text-xs font-normal text-muted">{t}</th>
                      {columns.map((c) => {
                        const b = cell.get(`${c.id}|${t}`);
                        return (
                          <td key={c.id} className="border-l border-line p-1.5 align-top">
                            {b ? (
                              <div className={cn("flex h-full min-h-16 flex-col justify-between rounded-md p-2", CELL[b.status])}>
                                <p className="text-xs font-semibold">{b.service.name}</p>
                                <p className="mt-2 text-xs">{b.customer.name} · {STATUS_LABEL[b.status]}</p>
                              </div>
                            ) : (
                              <div className="flex min-h-16 items-center justify-center rounded-md bg-surface-2/60 text-xs text-muted">Open slot</div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <ActionQueue items={queue} timeZone={tz} />
      </div>
    </div>
  );
}

function ScheduleSkeleton(): ReactNode {
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-72" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}
      </div>
      <Skeleton className="h-96" />
    </div>
  );
}

export default function AdminPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<ScheduleSkeleton />}>
      <Schedule searchParams={searchParams} />
    </Suspense>
  );
}
