import assert from "node:assert/strict";
import { test } from "node:test";
import { groupByLocalDate, paddedDates } from "./slots";

const iso = (dates: Date[]) => dates.map((d) => d.toISOString());

test("the same instants fall on different days for a viewer in another timezone", () => {
  const slots = [
    new Date("2026-12-01T23:00:00Z"), // 02:00 on Dec 2 in Nairobi (UTC+3), 18:00 on Dec 1 in New York (UTC-5)
    new Date("2026-12-02T08:00:00Z"), // 11:00 Dec 2 Nairobi, 03:00 Dec 2 New York
  ];
  assert.deepEqual(Object.keys(groupByLocalDate(slots, "Africa/Nairobi")), ["2026-12-02"]);
  assert.deepEqual(Object.keys(groupByLocalDate(slots, "America/New_York")), ["2026-12-01", "2026-12-02"]);
});

test("a month filter drops days that belong to a neighbouring month for the viewer", () => {
  const slots = [new Date("2026-11-30T23:30:00Z"), new Date("2026-12-01T10:00:00Z")];
  // In Nairobi the first one is already Dec 1 at 02:30; in New York it is still Nov 30.
  assert.deepEqual(Object.keys(groupByLocalDate(slots, "Africa/Nairobi", "2026-12")), ["2026-12-01"]);
  assert.deepEqual(Object.keys(groupByLocalDate(slots, "America/New_York", "2026-12")), ["2026-12-01"]);
  assert.deepEqual(iso(groupByLocalDate(slots, "America/New_York", "2026-12")["2026-12-01"]), ["2026-12-01T10:00:00.000Z"]);
});

test("padding adds whole days around the month", () => {
  const d = paddedDates("2026-12", 2);
  assert.equal(d[0], "2026-11-29");
  assert.equal(d[1], "2026-11-30");
  assert.equal(d[2], "2026-12-01");
  assert.equal(d.at(-1), "2027-01-02");
  assert.equal(d.length, 31 + 4);
});
