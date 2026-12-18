import "server-only";
import { Resend } from "resend";
import { REMINDER_HOURS } from "@/lib/bookingService";
import { bookingEmails, type BookingEvent } from "@/lib/email/templates";
import { prisma } from "@/lib/prisma";

// Resend's shared test sender. It only delivers to your own Resend account address until you verify a domain.
const DEFAULT_FROM = "Bookly <onboarding@resend.dev>";

/**
 * Send the emails for one booking event. Returns true only if every message was accepted by Resend.
 * It never throws: the booking is already saved, so a mail problem is logged, not shown as a failure.
 */
async function sendBookingEmails(bookingId: string, event: BookingEvent, actorId?: string): Promise<boolean> {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.warn(`[email] RESEND_API_KEY is not set, skipping "${event}" email`);
      return false;
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        service: { select: { name: true, currency: true } },
        provider: { select: { name: true, email: true, timezone: true } },
        customer: { select: { name: true, email: true, timezone: true } },
      },
    });
    if (!booking) return false;

    const emails = bookingEmails(
      event,
      {
        status: booking.status,
        serviceName: booking.service.name,
        providerName: booking.provider.name,
        providerEmail: booking.provider.email,
        customerName: booking.customer.name,
        customerEmail: booking.customer.email,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        providerTimeZone: booking.provider.timezone,
        customerTimeZone: booking.customer.timezone,
        price: booking.priceAtBooking,
        currency: booking.service.currency,
        notes: booking.notes,
      },
      {
        // Whoever isn't the customer (provider or admin) counts as the provider side.
        cancelledBy: actorId === booking.customerId ? "customer" : "provider",
        appUrl: process.env.APP_URL,
      },
    );

    const resend = new Resend(apiKey);
    const from = process.env.EMAIL_FROM || DEFAULT_FROM;
    let allSent = true;
    // One at a time: Resend limits requests per second. One failure doesn't stop the next.
    for (const email of emails) {
      // The SDK reports API errors in the result instead of throwing.
      const { data, error } = await resend.emails.send({ from, ...email });
      if (error) {
        allSent = false;
        console.error(`[email] "${event}" not sent: ${error.message}`);
      } else console.log(`[email] "${event}" sent (id ${data?.id})`);
    }
    return allSent;
  } catch (error) {
    console.error(`[email] "${event}" failed:`, error);
    return false;
  }
}

/** Email the people involved in a booking. Call it inside `after()` so nobody waits for it. */
export async function notifyBooking(bookingId: string, event: BookingEvent, actorId?: string) {
  await sendBookingEmails(bookingId, event, actorId);
}

/**
 * Send a reminder for every confirmed booking that starts within the next REMINDER_HOURS and hasn't
 * had one. Safe to run as often as you like (e.g. hourly): each booking is "claimed" first, so two
 * overlapping runs can't email the same person twice, and a failed send is un-claimed to retry next run.
 */
export async function sendDueReminders(now = new Date()) {
  const due = await prisma.booking.findMany({
    where: {
      status: "CONFIRMED",
      reminderSentAt: null,
      startsAt: { gt: now, lte: new Date(now.getTime() + REMINDER_HOURS * 3_600_000) },
    },
    select: { id: true },
    take: 100,
  });

  let sent = 0;
  let failed = 0;
  for (const { id } of due) {
    const claim = await prisma.booking.updateMany({ where: { id, reminderSentAt: null }, data: { reminderSentAt: now } });
    if (claim.count === 0) continue; // another run got there first
    if (await sendBookingEmails(id, "reminder")) sent++;
    else {
      failed++;
      await prisma.booking.update({ where: { id }, data: { reminderSentAt: null } });
    }
  }
  return { due: due.length, sent, failed };
}
