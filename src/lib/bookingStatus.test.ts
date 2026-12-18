import assert from "node:assert/strict";
import { test } from "node:test";
import { allowedActions, isLockedByPolicy } from "./bookingStatus";

const now = new Date("2026-11-25T12:00:00Z");
const hoursFromNow = (h: number) => new Date(now.getTime() + h * 3_600_000);
const future = hoursFromNow(48);
const past = hoursFromNow(-24);

test("a pending request: provider confirms or declines, customer can withdraw or move it", () => {
  const b = { status: "PENDING" as const, startsAt: future };
  assert.deepEqual(allowedActions(b, "provider", now), ["confirm", "cancel"]);
  assert.deepEqual(allowedActions(b, "customer", now), ["cancel", "reschedule"]);
});

test("a pending request whose time has passed is expired", () => {
  assert.deepEqual(allowedActions({ status: "PENDING", startsAt: past }, "provider", now), []);
});

test("confirmed: cancel before it starts, record the outcome after", () => {
  assert.deepEqual(allowedActions({ status: "CONFIRMED", startsAt: future }, "customer", now), ["cancel", "reschedule"]);
  assert.deepEqual(allowedActions({ status: "CONFIRMED", startsAt: future }, "provider", now), ["cancel"]);
  assert.deepEqual(allowedActions({ status: "CONFIRMED", startsAt: past }, "provider", now), ["complete", "no_show"]);
  assert.deepEqual(allowedActions({ status: "CONFIRMED", startsAt: past }, "customer", now), []);
});

test("outcomes can be corrected by the provider only; cancelled is final", () => {
  assert.deepEqual(allowedActions({ status: "NO_SHOW", startsAt: past }, "provider", now), ["complete"]);
  assert.deepEqual(allowedActions({ status: "COMPLETED", startsAt: past }, "customer", now), []);
  assert.deepEqual(allowedActions({ status: "CANCELLED", startsAt: future }, "provider", now), []);
});

test("cancellation policy: customers are locked inside the notice window, providers never", () => {
  const confirmed = (h: number) => ({ status: "CONFIRMED" as const, startsAt: hoursFromNow(h) });
  assert.deepEqual(allowedActions(confirmed(23), "customer", now, 24), []);
  assert.deepEqual(allowedActions(confirmed(25), "customer", now, 24), ["cancel", "reschedule"]);
  assert.deepEqual(allowedActions(confirmed(24), "customer", now, 24), ["cancel", "reschedule"], "exactly 24h out is still allowed");
  assert.deepEqual(allowedActions(confirmed(1), "provider", now, 24), ["cancel"]);
  assert.deepEqual(allowedActions(confirmed(1), "customer", now, 0), ["cancel", "reschedule"], "0 hours means no restriction");
});

test("the policy doesn't apply to unanswered requests or to bookings that already started", () => {
  assert.deepEqual(allowedActions({ status: "PENDING", startsAt: hoursFromNow(1) }, "customer", now, 24), ["cancel", "reschedule"]);
  assert.equal(isLockedByPolicy({ status: "PENDING", startsAt: hoursFromNow(1) }, now, 24), false);
  assert.equal(isLockedByPolicy({ status: "CONFIRMED", startsAt: past }, now, 24), false);
});
