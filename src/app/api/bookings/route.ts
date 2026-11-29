import { after, NextResponse } from "next/server";
import { badRequest, guard, handleError, readJson } from "@/lib/http";
import { createBooking, listCustomerBookings } from "@/lib/bookingService";
import { notifyBooking } from "@/lib/notifications";
import { createBookingSchema } from "@/schemas/booking";

/** GET /api/bookings: the signed-in user's bookings (as a customer). */
export async function GET() {
  const { user, response } = await guard();
  if (response) return response;
  return NextResponse.json(await listCustomerBookings(user.id));
}

/** POST /api/bookings: book a service at a start time. 409 if someone else holds it. */
export async function POST(request: Request) {
  const { user, response } = await guard();
  if (response) return response;

  const parsed = createBookingSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error);

  try {
    const booking = await createBooking(user.id, parsed.data);
    after(() => notifyBooking(booking.id, "created")); // runs once the response has been sent
    return NextResponse.json(booking, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
