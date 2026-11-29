import "server-only";
import { Resend } from "resend";
import { bookingEmails, type BookingEvent } from "@/lib/email/templates";
import { prisma } from "@/lib/prisma";

// Resend's shared test sender. It only delivers to your own Resend account address until you verify a domain.
const DEFAULT_FROM = "Bookly <onboarding@resend.dev>";

/**
 * Email the people involved in a booking. Call it inside `after()` so nobody waits for it.
 * It never throws: the booking is already saved, so a mail problem is logged, not shown as a failure.
 */
export async function notifyBooking(bookingId: string, event: BookingEvent, actorId?: string) {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.warn(`[email] RESEND_API_KEY is not set, skipping "${event}" email`);
      return;
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        service: { select: { name: true, currency: true } },
        provider: { select: { name: true, email: true, timezone: true } },
        customer: { select: { name: true, email: true } },
      },
    });
    if (!booking) return;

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
        timeZone: booking.provider.timezone,
        price: booking.priceAtBooking,
        currency: booking.service.currency,
        notes: booking.notes,
      },
      {
        cancelledBy: actorId === booking.providerId ? "provider" : "customer",
        appUrl: process.env.APP_URL,
      },
    );

    const resend = new Resend(apiKey);
    const from = process.env.EMAIL_FROM || DEFAULT_FROM;
    // One at a time: Resend limits requests per second. One failure doesn't stop the next.
    for (const email of emails) {
      // The SDK reports API errors in the result instead of throwing.
      const { data, error } = await resend.emails.send({ from, ...email });
      if (error) console.error(`[email] "${event}" not sent: ${error.message}`);
      else console.log(`[email] "${event}" sent (id ${data?.id})`);
    }
  } catch (error) {
    console.error(`[email] "${event}" failed:`, error);
  }
}
