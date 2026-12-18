"use client";

import {
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDetectedTimeZone } from "@/components/TimezoneSelect";
import {
  Alert,
  Badge,
  Button,
  Card,
  Skeleton,
  Textarea,
  buttonClass,
  cn,
} from "@/components/ui";
import { validate } from "@/lib/validate";
import { createBookingSchema } from "@/schemas/booking";
import {
  formatDate,
  formatDuration,
  formatPrice,
  formatTime,
  formatTimeRange,
  timeZoneLabel,
} from "@/lib/format";

export type FlowService = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  currency: string;
  providerName: string;
};

type Props = {
  mode: "create" | "reschedule";
  service: FlowService;
  timeZone: string;
  signedIn: boolean;
  bookingId?: string;
  /** Reschedule only: the booking's current start. */
  currentStartsAt?: string;
  /** A previously chosen slot (e.g. restored after signing in). */
  initialStart?: string;
  /** The provider confirms each request before it is final. */
  requiresApproval?: boolean;
  /** The provider's notice window, shown before confirming. */
  cancellationHours?: number;
};

type Days = Record<string, string[]>;
type Done = { startsAt: string; endsAt: string; pending: boolean };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HORIZON_MONTHS = 3;

function localDay(instant: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthTitle(month: string) {
  return new Intl.DateTimeFormat("en", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(`${month}-01T12:00:00Z`));
}

function dayLabel(date: string) {
  return new Intl.DateTimeFormat("en", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${date}T12:00:00Z`));
}

/** Monday-first grid of the month: leading blanks, then every date. */
function monthCells(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [
    ...Array<null>(lead).fill(null),
    ...Array.from(
      { length: count },
      (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];
}

function calendarFile(
  title: string,
  startIso: string,
  endIso: string,
  details: string,
) {
  const fmt = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Bookly//EN",
    "BEGIN:VEVENT",
    `UID:${startIso}-${title}@bookly`,
    `DTSTAMP:${fmt(new Date().toISOString())}`,
    `DTSTART:${fmt(startIso)}`,
    `DTEND:${fmt(endIso)}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${details}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

/** Opens Google Calendar's "new event" screen pre-filled; the person just presses Save. No Google login in our app needed. */
function googleCalendarUrl(title: string, startIso: string, endIso: string, details: string, timeZone: string) {
  const fmt = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmt(startIso)}/${fmt(endIso)}`,
    details,
    ctz: timeZone,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

function Step({
  n,
  label,
  state,
}: {
  n: number;
  label: string;
  state: "done" | "current" | "todo";
}) {
  return (
    <li
      className="flex items-center gap-2"
      aria-current={state === "current" ? "step" : undefined}
    >
      <span
        className={cn(
          "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
          state === "done" && "bg-brand text-brand-fg",
          state === "current" && "bg-brand-soft text-brand ring-2 ring-brand",
          state === "todo" && "bg-surface-2 text-muted",
        )}
      >
        {state === "done" ? <Check className="size-3.5" aria-hidden /> : n}
      </span>
      <span
        className={cn(
          "hidden text-sm font-medium sm:inline",
          state === "todo" ? "text-muted" : "text-fg",
        )}
      >
        {label}
      </span>
    </li>
  );
}

export default function BookingFlow({
  mode,
  service,
  timeZone: providerTimeZone,
  signedIn,
  bookingId,
  currentStartsAt,
  initialStart,
  requiresApproval,
  cancellationHours,
}: Props) {
  const router = useRouter();
  // Everything is shown in the viewer's own timezone (the provider's until the browser's is known).
  const detected = useDetectedTimeZone();
  const timeZone = detected ?? providerTimeZone;
  const today = useMemo(() => localDay(new Date(), timeZone), [timeZone]);
  const thisMonth = today.slice(0, 7);

  const startMonth = useMemo(() => {
    const seed = initialStart ?? currentStartsAt;
    return seed ? localDay(new Date(seed), timeZone).slice(0, 7) : thisMonth;
  }, [initialStart, currentStartsAt, timeZone, thisMonth]);

  const [month, setMonth] = useState(
    startMonth < thisMonth ? thisMonth : startMonth,
  );
  const [cache, setCache] = useState<Record<string, Days>>({});
  const [version, setVersion] = useState(0); // bump to refetch after a conflict
  const [loadError, setLoadError] = useState<string | null>(null);

  // undefined = "not chosen yet, use the smart default"; null = "explicitly nothing selected".
  const [pickedDate, setSelectedDate] = useState<string | null | undefined>(
    undefined,
  );
  const [pickedStart, setSelectedStart] = useState<string | null | undefined>(
    undefined,
  );
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  const touched = useRef(false); // once the person navigates themselves, stop auto-advancing months
  const advances = useRef(0);

  const cacheKey = `${timeZone}|${month}`;
  const days = cache[cacheKey];
  const loading = !days && !loadError;

  /* ---- load a month of open times (cached per month) ---- */
  useEffect(() => {
    if (days) return;
    const ctrl = new AbortController();
    const qs = new URLSearchParams({ month, tz: timeZone });
    if (bookingId) qs.set("excludeBookingId", bookingId);

    fetch(`/api/services/${service.id}/availability?${qs}`, {
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("load"))))
      .then((d: { days: Days }) => {
        setCache((c) => ({ ...c, [cacheKey]: d.days }));
        // Nothing left this month and the person hasn't navigated: jump to the next month with openings.
        if (
          Object.keys(d.days).length === 0 &&
          !touched.current &&
          advances.current < HORIZON_MONTHS
        ) {
          advances.current += 1;
          setMonth(addMonths(month, 1));
        }
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError")
          setLoadError(
            "We couldn't load available times. Check your connection and try again.",
          );
      });
    return () => ctrl.abort();
  }, [month, days, service.id, bookingId, version, timeZone, cacheKey]);

  /* ---- smart defaults, derived rather than synced: restore a prior choice, else the first open day ---- */
  const defaultDate = useMemo(() => {
    if (!days) return null;
    if (initialStart) {
      const d = localDay(new Date(initialStart), timeZone);
      if (days[d]?.includes(initialStart)) return d;
    }
    return Object.keys(days).sort()[0] ?? null;
  }, [days, initialStart, timeZone]);

  const selectedDate = pickedDate !== undefined ? pickedDate : defaultDate;
  const selectedStart =
    pickedStart !== undefined
      ? pickedStart
      : initialStart &&
          selectedDate &&
          days?.[selectedDate]?.includes(initialStart)
        ? initialStart
        : null;

  const slots = useMemo(
    () => (selectedDate && days ? (days[selectedDate] ?? []) : []),
    [selectedDate, days],
  );
  const groups = useMemo(() => {
    const g = {
      Morning: [] as string[],
      Afternoon: [] as string[],
      Evening: [] as string[],
    };
    for (const iso of slots) {
      const hour = Number(formatTime(iso, timeZone).slice(0, 2));
      (hour < 12 ? g.Morning : hour < 17 ? g.Afternoon : g.Evening).push(iso);
    }
    return Object.entries(g).filter(([, v]) => v.length);
  }, [slots, timeZone]);

  const endOf = (iso: string) =>
    new Date(
      new Date(iso).getTime() + service.durationMinutes * 60_000,
    ).toISOString();
  const step = !selectedDate ? 2 : !selectedStart ? 3 : 4;

  function goMonth(delta: number) {
    touched.current = true;
    setLoadError(null);
    setMonth((m) => addMonths(m, delta));
    setSelectedDate(null);
    setSelectedStart(null);
  }

  function retry() {
    setLoadError(null);
    setVersion((v) => v + 1);
  }

  async function confirm() {
    if (!selectedStart) return;
    setError(null);
    if (mode === "create") {
      const check = validate(createBookingSchema, { serviceId: service.id, startsAt: selectedStart, notes: notes.trim() || undefined });
      if (!check.ok) return setError(check.first);
    }
    setSubmitting(true);
    try {
      const res =
        mode === "create"
          ? await fetch("/api/bookings", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                serviceId: service.id,
                startsAt: selectedStart,
                notes: notes.trim() || undefined,
              }),
            })
          : await fetch(`/api/bookings/${bookingId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ startsAt: selectedStart }),
            });

      if (res.ok) {
        const b = await res.json();
        setDone({ startsAt: b.startsAt, endsAt: b.endsAt, pending: b.status === "PENDING" });
        router.refresh();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        router.push(
          `/login?next=${encodeURIComponent(`/book/${service.id}?start=${selectedStart}`)}`,
        );
        return;
      }
      setError(data.error ?? "Something went wrong. Please try again.");
      if (res.status === 409 || res.status === 422) {
        // The slot is gone: drop the choice and reload fresh times.
        setSelectedStart(null);
        setCache({});
        setVersion((v) => v + 1);
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  /* ------------------------------ success screen ----------------------------- */
  if (done) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
          <CheckCircle2 className="size-8" aria-hidden />
        </div>
        <h2 className="text-2xl font-semibold">
          {done.pending
            ? "Request sent"
            : mode === "create"
              ? "You are booked!"
              : "Booking rescheduled"}
        </h2>
        <p className="mt-1 text-muted">
          {done.pending
            ? `${service.providerName} needs to confirm it. The time is held for you meanwhile.`
            : "We have saved your appointment."}
        </p>
        <dl className="mx-auto mt-6 max-w-sm divide-y divide-line rounded-xl border border-line text-left text-sm">
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-muted">Service</dt>
            <dd className="font-medium">{service.name}</dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-muted">With</dt>
            <dd className="font-medium">{service.providerName}</dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-muted">Date</dt>
            <dd className="font-medium">
              {formatDate(done.startsAt, timeZone)}
            </dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-muted">Time</dt>
            <dd className="font-medium">
              {formatTimeRange(done.startsAt, done.endsAt, timeZone)}{" "}
              <span className="text-muted">
                ({timeZoneLabel(timeZone, new Date(done.startsAt))})
              </span>
            </dd>
          </div>
        </dl>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          {/* Only offer calendar links once the appointment is certain. */}
          {!done.pending && (
          <>
          <a
            href={googleCalendarUrl(service.name, done.startsAt, done.endsAt, `With ${service.providerName}`, timeZone)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass({ variant: "secondary" })}
          >
            <CalendarPlus className="size-4" aria-hidden /> Add to Google Calendar
          </a>
          <a
            href={calendarFile(service.name, done.startsAt, done.endsAt, `With ${service.providerName}`)}
            download="booking.ics"
            className={buttonClass({ variant: "ghost" })}
          >
            Apple / Outlook (.ics)
          </a>
          </>
          )}
          <Link href="/bookings" className={buttonClass()}>
            View my bookings
          </Link>
        </div>
      </Card>
    );
  }

  /* ---------------------------------- flow ----------------------------------- */
  const cells = monthCells(month);

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      {/* Summary */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card className="p-5">
          <Badge tone="brand">
            {mode === "create" ? "Your service" : "Rescheduling"}
          </Badge>
          <h1 className="mt-3 text-xl font-semibold tracking-tight">
            {service.name}
          </h1>
          {service.description && (
            <p className="mt-2 text-sm text-muted">{service.description}</p>
          )}
          <ul className="mt-4 space-y-2.5 text-sm">
            <li className="flex items-center gap-2 text-muted">
              <User className="size-4" aria-hidden /> {service.providerName}
            </li>
            <li className="flex items-center gap-2 text-muted">
              <Clock className="size-4" aria-hidden />{" "}
              {formatDuration(service.durationMinutes)}
            </li>
            <li className="flex items-center gap-2 text-muted">
              <Globe className="size-4" aria-hidden />{" "}
              {detected ? "Your time" : "Times in"} {timeZone.replaceAll("_", " ")} ({timeZoneLabel(timeZone)})
            </li>
            {detected && detected !== providerTimeZone && (
              <li className="flex items-center gap-2 text-muted">
                <Globe className="size-4" aria-hidden /> {service.providerName} is in {providerTimeZone.replaceAll("_", " ")}
              </li>
            )}
          </ul>
          <p className="mt-4 border-t border-line pt-4 text-2xl font-semibold">
            {formatPrice(service.price, service.currency)}
          </p>

          {mode === "reschedule" && currentStartsAt && (
            <div className="mt-4 rounded-lg bg-surface-2 p-3 text-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                Current booking
              </p>
              <p className="mt-1 font-medium line-through decoration-muted">
                {formatDate(currentStartsAt, timeZone, "short")} ·{" "}
                {formatTime(currentStartsAt, timeZone)}
              </p>
            </div>
          )}
          {selectedStart && (
            <div className="mt-4 rounded-lg bg-brand-soft p-3 text-sm text-brand">
              <p className="text-xs font-medium uppercase tracking-wide opacity-80">
                {mode === "create" ? "Selected time" : "New time"}
              </p>
              <p className="mt-1 font-semibold">
                {formatDate(selectedStart, timeZone, "short")} ·{" "}
                {formatTimeRange(selectedStart, endOf(selectedStart), timeZone)}
              </p>
            </div>
          )}
        </Card>
      </aside>

      {/* Picker */}
      <div className="space-y-6">
        <ol
          className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-4 py-3 sm:justify-start sm:gap-6"
          aria-label="Progress"
        >
          <Step n={1} label="Service" state="done" />
          <Step n={2} label="Date" state={step > 2 ? "done" : "current"} />
          <Step
            n={3}
            label="Time"
            state={step > 3 ? "done" : step === 3 ? "current" : "todo"}
          />
          <Step
            n={4}
            label={mode === "create" ? "Confirm" : "Confirm change"}
            state={step === 4 ? "current" : "todo"}
          />
        </ol>

        <Card className="p-5 sm:p-6">
          {loadError && (
            <div className="mb-4 space-y-3">
              <Alert>{loadError}</Alert>
              <Button variant="secondary" size="sm" onClick={retry}>
                Try again
              </Button>
            </div>
          )}

          <div className="grid gap-8 md:grid-cols-[1fr_1fr]">
            {/* Calendar */}
            <section aria-labelledby="date-heading">
              <div className="mb-3 flex items-center justify-between">
                <h2 id="date-heading" className="font-semibold">
                  {monthTitle(month)}
                </h2>
                <div className="flex gap-1">
                  <button
                    onClick={() => goMonth(-1)}
                    disabled={month <= thisMonth}
                    aria-label="Previous month"
                    className="rounded-lg p-2 text-muted hover:bg-surface-2 disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    <ChevronLeft className="size-5" aria-hidden />
                  </button>
                  <button
                    onClick={() => goMonth(1)}
                    disabled={month >= addMonths(thisMonth, HORIZON_MONTHS)}
                    aria-label="Next month"
                    className="rounded-lg p-2 text-muted hover:bg-surface-2 disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    <ChevronRight className="size-5" aria-hidden />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS.map((d) => (
                  <div key={d} className="py-1 text-xs font-medium text-muted">
                    {d}
                  </div>
                ))}
                {cells.map((date, i) => {
                  if (!date) return <div key={`b${i}`} />;
                  const count = days?.[date]?.length ?? 0;
                  const selected = date === selectedDate;
                  return (
                    <button
                      key={date}
                      disabled={!count}
                      aria-pressed={selected}
                      aria-label={
                        count
                          ? `${dayLabel(date)}, ${count} times available`
                          : `${dayLabel(date)}, unavailable`
                      }
                      onClick={() => {
                        touched.current = true;
                        setSelectedDate(date);
                        setSelectedStart(null);
                        setError(null);
                      }}
                      className={cn(
                        "relative aspect-square rounded-lg text-sm font-medium transition-colors",
                        selected
                          ? "bg-brand text-brand-fg shadow-sm"
                          : count
                            ? "bg-brand-soft text-brand hover:ring-2 hover:ring-brand/40"
                            : "text-muted/50",
                        date === today && !selected && "ring-1 ring-line",
                      )}
                    >
                      {Number(date.slice(8))}
                    </button>
                  );
                })}
              </div>
              {loading && !days && <Skeleton className="mt-3 h-4 w-40" />}
              {days && Object.keys(days).length === 0 && !loading && (
                <p className="mt-3 text-sm text-muted">
                  No openings in {monthTitle(month)}. Try the next month.
                </p>
              )}
            </section>

            {/* Times */}
            <section aria-labelledby="time-heading" aria-live="polite">
              <h2 id="time-heading" className="mb-3 font-semibold">
                {selectedDate ? dayLabel(selectedDate) : "Pick a date"}
              </h2>
              {loading && !days ? (
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: 9 }, (_, i) => (
                    <Skeleton key={i} className="h-10" />
                  ))}
                </div>
              ) : !selectedDate ? (
                <p className="text-sm text-muted">
                  Choose a highlighted day to see available times.
                </p>
              ) : groups.length === 0 ? (
                <p className="text-sm text-muted">
                  No times left on this day. Pick another date.
                </p>
              ) : (
                <div className="space-y-4">
                  {groups.map(([label, list]) => (
                    <div key={label}>
                      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">
                        {label}
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {list.map((iso) => (
                          <button
                            key={iso}
                            aria-pressed={iso === selectedStart}
                            onClick={() => {
                              setSelectedStart(iso);
                              setError(null);
                            }}
                            className={cn(
                              "h-10 rounded-lg border text-sm font-medium transition-colors",
                              iso === selectedStart
                                ? "border-brand bg-brand text-brand-fg shadow-sm"
                                : "border-line hover:border-brand hover:bg-brand-soft",
                            )}
                          >
                            {formatTime(iso, timeZone)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </Card>

        {/* Confirm */}
        {selectedStart && (
          <Card className="p-5 sm:p-6">
            <h2 className="font-semibold">
              {mode === "create"
                ? "Confirm your booking"
                : "Confirm your new time"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {service.name} with {service.providerName} on{" "}
              <strong className="text-fg">
                {formatDate(selectedStart, timeZone)}
              </strong>{" "}
              at{" "}
              <strong className="text-fg">
                {formatTimeRange(selectedStart, endOf(selectedStart), timeZone)}
              </strong>
              .
            </p>

            {mode === "create" && signedIn && (
              <label className="mt-4 block">
                <span className="mb-1.5 block text-sm font-medium">
                  Notes for the provider{" "}
                  <span className="font-normal text-muted">(optional)</span>
                </span>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={500}
                  placeholder="Anything they should know?"
                />
              </label>
            )}

            {error && (
              <div className="mt-4">
                <Alert>{error}</Alert>
              </div>
            )}

            {cancellationHours !== undefined && (
              <p className="mt-3 text-sm text-muted">
                {cancellationHours > 0
                  ? `Free cancellation or changes until ${cancellationHours} hours before the appointment.`
                  : "You can cancel or change this any time before it starts."}
              </p>
            )}
            {requiresApproval && (
              <p className="mt-3 text-sm text-muted">
                This is a request: {service.providerName} confirms it before it is final.
              </p>
            )}

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              {signedIn ? (
                <Button
                  size="lg"
                  onClick={confirm}
                  loading={submitting}
                  className="sm:min-w-52"
                >
                  {submitting
                    ? "Confirming"
                    : mode === "create"
                      ? "Confirm booking"
                      : "Confirm new time"}
                </Button>
              ) : (
                <>
                  <Link
                    href={`/login?next=${encodeURIComponent(`/book/${service.id}?start=${selectedStart}`)}`}
                    className={buttonClass({ size: "lg" })}
                  >
                    Sign in to confirm
                  </Link>
                  <Link
                    href={`/register?next=${encodeURIComponent(`/book/${service.id}?start=${selectedStart}`)}`}
                    className={buttonClass({
                      size: "lg",
                      variant: "secondary",
                    })}
                  >
                    Create an account
                  </Link>
                </>
              )}
            </div>
            {!signedIn && (
              <p className="mt-3 text-xs text-muted">
                Your selected time is kept while you sign in.
              </p>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
