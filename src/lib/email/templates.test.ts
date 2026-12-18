import assert from "node:assert/strict";
import { test } from "node:test";
import { bookingEmails, type BookingEmailData } from "./templates";

const booking: BookingEmailData = {
  status: "CONFIRMED",
  serviceName: "Haircut",
  providerName: "Sam",
  providerEmail: "sam@provider.test",
  customerName: "Alex",
  customerEmail: "alex@customer.test",
  startsAt: new Date("2026-12-01T07:00:00Z"),
  endsAt: new Date("2026-12-01T08:00:00Z"),
  providerTimeZone: "Africa/Nairobi",
  customerTimeZone: "Africa/Nairobi",
  price: 1500,
  currency: "KES",
  notes: null,
};

test("a new booking emails the customer and the provider, with the provider's local time", () => {
  const [customer, provider] = bookingEmails("created", booking);
  assert.equal(customer.to, "alex@customer.test");
  assert.match(customer.subject, /^Booking confirmed: Haircut/);
  assert.match(customer.text, /10:00 – 11:00/);
  assert.equal(provider.to, "sam@provider.test");
  assert.match(provider.subject, /^New booking:/);
});

test("each person sees the time in their own timezone", () => {
  const [customer, provider] = bookingEmails("created", { ...booking, customerTimeZone: "America/New_York" });
  assert.match(customer.text, /02:00 – 03:00/);
  assert.match(provider.text, /10:00 – 11:00/);
});

test("a reminder goes to the customer only", () => {
  const emails = bookingEmails("reminder", booking);
  assert.equal(emails.length, 1);
  assert.equal(emails[0].to, "alex@customer.test");
  assert.match(emails[0].subject, /^Reminder: Haircut/);
});

test("a pending booking is worded as a request", () => {
  const [customer, provider] = bookingEmails("created", { ...booking, status: "PENDING" });
  assert.match(customer.subject, /^Request received/);
  assert.match(provider.subject, /^New booking request/);
});

test("approval only emails the customer; cancelling says who did it", () => {
  assert.equal(bookingEmails("confirmed", booking).length, 1);
  assert.match(bookingEmails("cancelled", booking, { cancelledBy: "provider" })[0].text, /Sam cancelled or declined/);
  assert.match(bookingEmails("cancelled", booking, { cancelledBy: "customer" })[1].text, /Alex cancelled/);
});

test("user-typed text is escaped in the HTML", () => {
  const [, provider] = bookingEmails("created", { ...booking, notes: '<a href="http://bad.test">click</a>' });
  assert.ok(!provider.html.includes('<a href="http://bad.test">'));
  assert.ok(provider.html.includes("&#60;a href="));
});

test("links only appear when the site address is configured", () => {
  assert.ok(!bookingEmails("confirmed", booking)[0].html.includes("<a "));
  assert.match(bookingEmails("confirmed", booking, { appUrl: "https://bookly.test/" })[0].html, /https:\/\/bookly\.test\/bookings/);
});
