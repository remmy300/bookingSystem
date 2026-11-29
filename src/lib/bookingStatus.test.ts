import assert from "node:assert/strict";
import { test } from "node:test";
import { allowedActions } from "./bookingStatus";

const now = new Date("2026-11-25T12:00:00Z");
const future = new Date("2026-11-26T12:00:00Z");
const past = new Date("2026-11-24T12:00:00Z");

test("a pending request: provider confirms or declines, customer can only cancel", () => {
  const b = { status: "PENDING" as const, startsAt: future };
  assert.deepEqual(allowedActions(b, "provider", now), ["confirm", "cancel"]);
  assert.deepEqual(allowedActions(b, "customer", now), ["cancel"]);
});

test("a pending request whose time has passed is expired", () => {
  assert.deepEqual(allowedActions({ status: "PENDING", startsAt: past }, "provider", now), []);
});

test("confirmed: cancel before it starts, record the outcome after", () => {
  assert.deepEqual(allowedActions({ status: "CONFIRMED", startsAt: future }, "customer", now), ["cancel"]);
  assert.deepEqual(allowedActions({ status: "CONFIRMED", startsAt: past }, "provider", now), ["complete", "no_show"]);
  assert.deepEqual(allowedActions({ status: "CONFIRMED", startsAt: past }, "customer", now), []);
});

test("outcomes can be corrected by the provider only; cancelled is final", () => {
  assert.deepEqual(allowedActions({ status: "NO_SHOW", startsAt: past }, "provider", now), ["complete"]);
  assert.deepEqual(allowedActions({ status: "COMPLETED", startsAt: past }, "customer", now), []);
  assert.deepEqual(allowedActions({ status: "CANCELLED", startsAt: future }, "provider", now), []);
});
