"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { BrowseService } from "@/components/ServiceBrowser";
import { useDetectedTimeZone } from "@/components/TimezoneSelect";
import { Alert, Skeleton, buttonClass, cn } from "@/components/ui";
import { formatDuration, formatPrice, formatTime, timeZoneLabel } from "@/lib/format";

const DATES_SHOWN = 5;

type Days = Record<string, string[]>;

/** "2026-12" plus n months. */
function monthFrom(date: Date, n: number) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + n, 1)).toISOString().slice(0, 7);
}

function part(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en", { timeZone: "UTC", ...options }).format(new Date(`${date}T12:00:00Z`));
}

/** Side panel on the home page: the next open days and times. Confirming happens on the booking page. */
export default function QuickBook({ service }: { service: BrowseService }) {
  const timeZone = useDetectedTimeZone() ?? service.timeZone;
  const [loaded, setLoaded] = useState<{ timeZone: string; days: Days } | null>(null);
  const [failed, setFailed] = useState(false);
  const [pickedDate, setDate] = useState<string | null>(null);
  const [pickedStart, setStart] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    async function load() {
      const now = new Date();
      let days: Days = {};
      // Look ahead a few months only until there are enough open days to fill the strip.
      for (let n = 0; n < 3 && Object.keys(days).length < DATES_SHOWN; n++) {
        const qs = new URLSearchParams({ month: monthFrom(now, n), tz: timeZone });
        const res = await fetch(`/api/services/${service.id}/availability?${qs}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error("load");
        days = { ...days, ...((await res.json()) as { days: Days }).days };
      }
      setFailed(false);
      setLoaded({ timeZone, days });
    }
    load().catch((e: Error) => {
      if (e.name !== "AbortError") setFailed(true);
    });
    return () => ctrl.abort();
  }, [service.id, timeZone]);

  const days = loaded?.timeZone === timeZone ? loaded.days : null;
  const dates = days ? Object.keys(days).sort().slice(0, DATES_SHOWN) : [];
  const date = pickedDate && dates.includes(pickedDate) ? pickedDate : dates[0];
  const slots = date && days ? days[date] : [];
  const start = pickedStart && slots.includes(pickedStart) ? pickedStart : null;
  const href = start ? `/book/${service.id}?start=${encodeURIComponent(start)}` : `/book/${service.id}`;

  return (
    <aside aria-label="Booking summary and time selection" className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6">
      <div className="flex items-start justify-between gap-2 border-b border-line pb-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted">Selected service</p>
          <h2 className="text-lg font-semibold leading-6">{service.name}</h2>
          <p className="text-xs text-muted">{service.providerName}</p>
        </div>
        <div className="shrink-0 text-right tabular-nums">
          <p className="font-semibold">{formatPrice(service.price, service.currency)}</p>
          <p className="font-mono text-xs text-muted">{formatDuration(service.durationMinutes)}</p>
        </div>
      </div>

      {failed ? (
        <Alert>We couldn&apos;t load open times. Try the full calendar below.</Alert>
      ) : !days ? (
        <Skeleton className="h-40" />
      ) : dates.length === 0 ? (
        <p className="text-sm text-muted">No open times in the next few months.</p>
      ) : (
        <>
          <fieldset>
            <legend className="mb-1 text-xs font-semibold">Select date</legend>
            <div className="grid grid-cols-5 gap-1">
              {dates.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={d === date}
                  aria-label={part(d, { weekday: "long", day: "numeric", month: "long" })}
                  onClick={() => {
                    setDate(d);
                    setStart(null);
                  }}
                  className={cn("flex flex-col items-center rounded-lg border py-2", d === date ? "border-brand bg-brand text-brand-fg" : "border-line bg-brand-soft hover:border-brand")}
                >
                  <span className="text-xs">{part(d, { weekday: "short" })}</span>
                  <span className="text-sm font-semibold tabular-nums">{part(d, { day: "numeric" })}</span>
                  <span className="text-[11px]">{part(d, { month: "short" })}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-1 text-xs font-semibold">Available times ({timeZoneLabel(timeZone)})</legend>
            <div className="grid max-h-48 grid-cols-3 gap-1 overflow-y-auto p-0.5">
              {slots.map((iso) => (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={iso === start}
                  onClick={() => setStart(iso)}
                  className={cn("rounded-lg border px-2 py-1 font-mono text-xs tabular-nums", iso === start ? "border-brand bg-brand text-brand-fg" : "border-line bg-surface hover:border-brand")}
                >
                  {formatTime(iso, timeZone)}
                </button>
              ))}
            </div>
          </fieldset>
        </>
      )}

      <p className="flex items-center gap-1 text-xs text-muted">
        <ShieldCheck className="size-4 shrink-0" aria-hidden />
        {service.cancellationHours === 0
          ? "Free to reschedule or cancel any time before the start."
          : `Free to reschedule or cancel up to ${service.cancellationHours}h before the start.`}
      </p>

      <Link href={href} className={buttonClass({ full: true })}>
        {start ? "Review & confirm" : "See the full calendar"}
      </Link>
    </aside>
  );
}
