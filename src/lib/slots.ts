import { TZDate } from "@date-fns/tz";

import { DEFAULT_TIMEZONE } from "./timezone";

export { DEFAULT_TIMEZONE, isValidTimeZone } from "./timezone";

type Rule = { startTime: string; endTime: string };
type Busy = { startsAt: Date; endsAt: Date };

type Params = {
  /** Calendar date in the provider's timezone, "YYYY-MM-DD". */
  date: string;
  /** Working intervals for that weekday ("HH:mm"). The gap between two rules is a break. */
  rules: Rule[];
  /** Existing bookings that block time. */
  bookings: Busy[];
  durationMinutes: number;
  stepMinutes?: number;
  /** Slots starting at or before this instant are dropped. */
  now?: Date;
  /** IANA timezone the rules and `date` are expressed in. */
  timeZone?: string;
};

/** Wall-clock `date` + `time` in `timeZone` -> the real instant. */
function toDate(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(new TZDate(y, m - 1, d, hh, mm, 0, timeZone).getTime());
}

export function generateSlots({
  date,
  rules,
  bookings,
  durationMinutes,
  stepMinutes = 30,
  now = new Date(),
  timeZone = DEFAULT_TIMEZONE,
}: Params): Date[] {
  const slots: Date[] = [];
  const stepMs = stepMinutes * 60_000;
  const durationMs = durationMinutes * 60_000;

  for (const rule of rules) {
    const open = toDate(date, rule.startTime, timeZone);
    const close = toDate(date, rule.endTime, timeZone);

    for (
      let start = open.getTime();
      start + durationMs <= close.getTime();
      start += stepMs
    ) {
      const end = start + durationMs;

      const inPast = start <= now.getTime();
      // Half-open ranges: a booking ending exactly when a slot starts does not block it.
      const overlaps = bookings.some(
        (b) => start < b.endsAt.getTime() && end > b.startsAt.getTime(),
      );

      if (!inPast && !overlaps) slots.push(new Date(start));
    }
  }

  return slots;
}

/** Weekday (0 = Sunday) of a calendar date. The date has no timezone, so UTC noon is safe. */
export function dayOfWeek(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

/** The calendar date ("YYYY-MM-DD") an instant falls on in `timeZone`. */
export function localDate(instant: Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

/** Every "YYYY-MM-DD" in a "YYYY-MM" month. */
export function datesInMonth(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

/** `month` ("YYYY-MM") as dates, plus `pad` extra days on each side. */
export function paddedDates(month: string, pad: number): string[] {
  const dates = datesInMonth(month);
  const shift = (date: string, days: number) =>
    new Date(new Date(`${date}T12:00:00Z`).getTime() + days * 86_400_000).toISOString().slice(0, 10);
  return [
    ...Array.from({ length: pad }, (_, i) => shift(dates[0], i - pad)),
    ...dates,
    ...Array.from({ length: pad }, (_, i) => shift(dates[dates.length - 1], i + 1)),
  ];
}

/**
 * Group instants by the calendar day they fall on in `timeZone`. With `month`, keep only that
 * month's days. The same instant can be different days in different zones: 23:30 in Nairobi is
 * 15:30 the same day in New York, but 02:00 in Nairobi is still the previous evening there.
 */
export function groupByLocalDate(instants: Date[], timeZone: string, month?: string): Record<string, Date[]> {
  const out: Record<string, Date[]> = {};
  for (const instant of [...instants].sort((a, b) => a.getTime() - b.getTime())) {
    const date = localDate(instant, timeZone);
    if (month && !date.startsWith(month)) continue;
    (out[date] ??= []).push(instant);
  }
  return out;
}
