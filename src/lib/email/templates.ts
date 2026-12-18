/**
 * Who gets which email, and what it says. Pure functions (no network, no database) so they can be
 * unit-tested. Sending lives in src/lib/notifications.ts.
 */
import { formatDate, formatPrice, formatTimeRange, timeZoneLabel } from "../format";

export type BookingEvent = "created" | "confirmed" | "rescheduled" | "cancelled" | "reminder";

export type BookingEmailData = {
  status: string;
  serviceName: string;
  providerName: string;
  providerEmail: string;
  customerName: string;
  customerEmail: string;
  startsAt: Date;
  endsAt: Date;
  /** Each person gets the times in their own timezone. */
  providerTimeZone: string;
  customerTimeZone: string;
  price: number;
  currency: string;
  notes: string | null;
};

export type Email = { to: string; subject: string; html: string; text: string };

type Options = { cancelledBy?: "customer" | "provider"; appUrl?: string };

/** Names and notes are typed by users, so they must never be treated as HTML. */
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function render(
  to: string,
  subject: string,
  greeting: string,
  message: string,
  details: [string, string][],
  link?: { href: string; label: string },
): Email {
  const text = [
    `Hi ${greeting},`,
    "",
    message,
    "",
    ...details.map(([k, v]) => `${k}: ${v}`),
    ...(link ? ["", `${link.label}: ${link.href}`] : []),
  ].join("\n");

  const rows = details
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 16px 6px 0;color:#5b6577">${escapeHtml(k)}</td><td style="padding:6px 0;font-weight:600">${escapeHtml(v)}</td></tr>`,
    )
    .join("");

  // Inline styles and a table: email apps ignore most modern CSS.
  const html = `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
  <div style="background:#131a2a;color:#ffffff;padding:20px 24px;border-radius:12px 12px 0 0;font-size:18px;font-weight:700">Bookly</div>
  <div style="border:1px solid #e3e7ef;border-top:0;padding:24px;border-radius:0 0 12px 12px">
    <p>Hi ${escapeHtml(greeting)},</p>
    <p>${escapeHtml(message)}</p>
    <table style="border-collapse:collapse;margin:16px 0">${rows}</table>
    ${link ? `<a href="${escapeHtml(link.href)}" style="display:inline-block;background:#4338ca;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">${escapeHtml(link.label)}</a>` : ""}
  </div>
</div>`;

  return { to, subject, html, text };
}

export function bookingEmails(event: BookingEvent, b: BookingEmailData, options: Options = {}): Email[] {
  const when = (tz: string) =>
    `${formatDate(b.startsAt, tz)}, ${formatTimeRange(b.startsAt, b.endsAt, tz)} (${timeZoneLabel(tz, b.startsAt)})`;
  const short = (tz: string) => `${b.serviceName}, ${formatDate(b.startsAt, tz, "short")}`;
  const pending = b.status === "PENDING";
  const base = options.appUrl?.replace(/\/$/, "");

  const toCustomer = (subject: string, message: string) =>
    render(
      b.customerEmail,
      `${subject}: ${short(b.customerTimeZone)}`,
      b.customerName,
      message,
      [
        ["Service", b.serviceName],
        ["With", b.providerName],
        ["When", when(b.customerTimeZone)],
        ["Price", formatPrice(b.price, b.currency)],
      ],
      base ? { href: `${base}/bookings`, label: "View my bookings" } : undefined,
    );

  const toProvider = (subject: string, message: string) =>
    render(
      b.providerEmail,
      `${subject}: ${short(b.providerTimeZone)}`,
      b.providerName,
      message,
      [
        ["Service", b.serviceName],
        ["Customer", `${b.customerName} (${b.customerEmail})`],
        ["When", when(b.providerTimeZone)],
        ...(b.notes ? ([["Notes", b.notes]] as [string, string][]) : []),
      ],
      base ? { href: `${base}/provider`, label: "Open dashboard" } : undefined,
    );

  switch (event) {
    case "created":
      return pending
        ? [
            toCustomer("Request received", `${b.providerName} needs to confirm your request. The time is held for you meanwhile.`),
            toProvider("New booking request", `${b.customerName} is waiting for you to confirm or decline.`),
          ]
        : [
            toCustomer("Booking confirmed", "Your booking is confirmed."),
            toProvider("New booking", `${b.customerName} booked you.`),
          ];

    case "reminder":
      return [toCustomer("Reminder", "A friendly reminder: your appointment is coming up.")];

    case "confirmed":
      return [toCustomer("Booking confirmed", `${b.providerName} confirmed your booking.`)];

    case "rescheduled":
      return [
        toCustomer(
          "Booking moved",
          pending ? `Your new time is waiting for ${b.providerName} to confirm.` : "Your booking has a new time.",
        ),
        toProvider(
          "Booking moved",
          pending ? `${b.customerName} asked for a new time. Please confirm or decline.` : `${b.customerName} moved their booking.`,
        ),
      ];

    case "cancelled": {
      const byProvider = options.cancelledBy === "provider";
      return [
        toCustomer(
          "Booking cancelled",
          byProvider ? `${b.providerName} cancelled or declined this booking.` : "You cancelled this booking.",
        ),
        toProvider(
          "Booking cancelled",
          byProvider ? "You cancelled or declined this booking." : `${b.customerName} cancelled. The time is free again.`,
        ),
      ];
    }
  }
}
