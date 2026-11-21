// Converts between the database shape (several Availability rows per day) and the shape the
// editor works with (one row per day: open/close + an optional break).

export type DaySchedule = {
  dayOfWeek: number; // 0 = Sunday
  isOpen: boolean;
  start: string; // "HH:mm"
  end: string;
  breakStart: string | null;
  breakEnd: string | null;
};

export type AvailabilityRow = { dayOfWeek: number; startTime: string; endTime: string };

export const DEFAULT_START = "09:00";
export const DEFAULT_END = "17:00";
export const DEFAULT_BREAK = { start: "12:00", end: "13:00" };

/** Display order: Monday first. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function rowsToWeek(rows: AvailabilityRow[]): DaySchedule[] {
  return WEEK_ORDER.map((dayOfWeek) => {
    const day = rows.filter((r) => r.dayOfWeek === dayOfWeek).sort((a, b) => a.startTime.localeCompare(b.startTime));
    if (day.length === 0) {
      return { dayOfWeek, isOpen: false, start: DEFAULT_START, end: DEFAULT_END, breakStart: null, breakEnd: null };
    }
    const first = day[0];
    const last = day[day.length - 1];
    return {
      dayOfWeek,
      isOpen: true,
      start: first.startTime,
      end: last.endTime,
      // The gap between the first two intervals is the break.
      breakStart: day.length > 1 ? first.endTime : null,
      breakEnd: day.length > 1 ? day[1].startTime : null,
    };
  });
}

export function weekToRows(week: DaySchedule[]): AvailabilityRow[] {
  const rows: AvailabilityRow[] = [];
  for (const d of week) {
    if (!d.isOpen) continue;
    if (d.breakStart && d.breakEnd) {
      rows.push({ dayOfWeek: d.dayOfWeek, startTime: d.start, endTime: d.breakStart });
      rows.push({ dayOfWeek: d.dayOfWeek, startTime: d.breakEnd, endTime: d.end });
    } else {
      rows.push({ dayOfWeek: d.dayOfWeek, startTime: d.start, endTime: d.end });
    }
  }
  return rows;
}

/** Mon-Fri 09:00-17:00 with a 12:00-13:00 break. Given to new providers so they are bookable at once. */
export function defaultRows(): AvailabilityRow[] {
  return weekToRows(
    WEEK_ORDER.map((dayOfWeek) => ({
      dayOfWeek,
      isOpen: dayOfWeek >= 1 && dayOfWeek <= 5,
      start: DEFAULT_START,
      end: DEFAULT_END,
      breakStart: DEFAULT_BREAK.start,
      breakEnd: DEFAULT_BREAK.end,
    })),
  );
}
