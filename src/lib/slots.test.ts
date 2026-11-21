import assert from "node:assert/strict";
import { test } from "node:test";
import { generateSlots, localDate, datesInMonth, dayOfWeek } from "./slots";
import { rowsToWeek, weekToRows, defaultRows } from "./schedule";

const iso = (d: Date[]) => d.map((x) => x.toISOString());
const longAgo = new Date("2020-01-01T00:00:00Z");
const day = "2026-11-20";

test("break is respected", () => {
  // 1. Break: 09-12 + 13-17, 60-min service, 60-min step. Nairobi = UTC+3.
  const s: Date[] = generateSlots({
    date: day,
    rules: [
      { startTime: "09:00", endTime: "12:00" },
      { startTime: "13:00", endTime: "17:00" },
    ],
    bookings: [],
    durationMinutes: 60,
    stepMinutes: 60,
    now: longAgo,
    timeZone: "Africa/Nairobi",
  });
  assert.deepEqual(
    iso(s).map((x) => x.slice(11, 16)),
    ["06:00", "07:00", "08:00", "10:00", "11:00", "12:00", "13:00"],
  ); // 12:00-13:00 local (09:00-10:00Z) lunch absent
});

test("booked time is removed, back-to-back is kept", () => {
  // 2. Existing booking blocks overlap but back-to-back is fine.
  const s: Date[] = generateSlots({
    date: day,
    rules: [{ startTime: "09:00", endTime: "12:00" }],
    bookings: [
      {
        startsAt: new Date("2026-11-20T10:00:00+03:00"),
        endsAt: new Date("2026-11-20T11:00:00+03:00"),
      },
    ],
    durationMinutes: 60,
    stepMinutes: 60,
    now: longAgo,
    timeZone: "Africa/Nairobi",
  });
  assert.deepEqual(
    iso(s).map((x) => x.slice(11, 16)),
    ["06:00", "08:00"],
  );
});

test("slots never spill past closing time", () => {
  // 3. Service longer than the remaining window is not offered.
  const s: Date[] = generateSlots({
    date: day,
    rules: [{ startTime: "09:00", endTime: "10:30" }],
    bookings: [],
    durationMinutes: 60,
    stepMinutes: 30,
    now: longAgo,
    timeZone: "Africa/Nairobi",
  });
  assert.deepEqual(
    iso(s).map((x) => x.slice(11, 16)),
    ["06:00", "06:30"],
  );
});

test("past slots are dropped", () => {
  // 4. Past slots dropped.
  const s: Date[] = generateSlots({
    date: day,
    rules: [{ startTime: "09:00", endTime: "12:00" }],
    bookings: [],
    durationMinutes: 60,
    stepMinutes: 60,
    now: new Date("2026-11-20T07:30:00Z"),
    timeZone: "Africa/Nairobi",
  });
  assert.deepEqual(
    iso(s).map((x) => x.slice(11, 16)),
    ["08:00"],
  );
});

test("DST: 09:00 local maps to the right UTC instant", () => {
  // 5. DST: New York 2026-03-08 (spring forward) vs 03-09: 09:00 local is 14:00Z then 13:00Z.
  const ny = (d: string) =>
    generateSlots({
      date: d,
      rules: [{ startTime: "09:00", endTime: "10:00" }],
      bookings: [],
      durationMinutes: 60,
      now: longAgo,
      timeZone: "America/New_York",
    });
  assert.equal(ny("2026-03-07")[0].toISOString(), "2026-03-07T14:00:00.000Z");
  assert.equal(ny("2026-03-09")[0].toISOString(), "2026-03-09T13:00:00.000Z");
});

test("helpers", () => {
  // 6. helpers
  assert.equal(
    localDate(new Date("2026-11-20T22:30:00Z"), "Africa/Nairobi"),
    "2026-11-21",
  );
  assert.equal(dayOfWeek("2026-11-20"), 5);
  assert.equal(datesInMonth("2026-02").length, 28);
});

test("schedule round-trip", () => {
  // 7. schedule round-trip
  const rows = defaultRows();
  assert.equal(rows.length, 10);
  const week = rowsToWeek(rows);
  assert.deepEqual(
    weekToRows(week).sort(
      (a, b) =>
        a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime),
    ),
    rows.sort(
      (a, b) =>
        a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime),
    ),
  );
  assert.equal(week.find((d) => d.dayOfWeek === 0)!.isOpen, false);
  assert.equal(week.find((d) => d.dayOfWeek === 1)!.breakStart, "12:00");
});
