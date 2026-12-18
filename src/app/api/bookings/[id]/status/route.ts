import { after, NextResponse } from "next/server";
import { badRequest, guard, handleError, readJson } from "@/lib/http";
import { changeBookingStatus } from "@/lib/bookingService";
import { notifyBooking } from "@/lib/notifications";
import { statusSchema } from "@/schemas/booking";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/bookings/:id/status {action}: confirm, complete or no_show. Cancelling stays on DELETE. */
export async function POST(request: Request, { params }: Ctx) {
  const { user, response } = await guard();
  if (response) return response;

  const parsed = statusSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error);

  try {
    const { action } = parsed.data;
    const booking = await changeBookingStatus(user.id, (await params).id, action, { admin: user.role === "ADMIN" });
    // Completed and no-show are the provider's own records: no email.
    if (action === "confirm") after(() => notifyBooking(booking.id, "confirmed"));
    return NextResponse.json(booking);
  } catch (error) {
    return handleError(error);
  }
}
