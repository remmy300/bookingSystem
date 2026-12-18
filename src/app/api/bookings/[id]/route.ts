import { after, NextResponse } from "next/server";
import { badRequest, guard, handleError, readJson } from "@/lib/http";
import {
  cancelBooking,
  getBookingForCustomer,
  rescheduleBooking,
} from "@/lib/bookingService";
import { notifyBooking } from "@/lib/notifications";
import { rescheduleSchema } from "@/schemas/booking";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { user, response } = await guard();
  if (response) return response;
  try {
    return NextResponse.json(
      await getBookingForCustomer(user.id, (await params).id),
    );
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, { params }: Ctx) {
  const { user, response } = await guard();
  if (response) return response;

  const parsed = rescheduleSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error);

  try {
    const booking = await rescheduleBooking(user.id, (await params).id, parsed.data.startsAt);
    after(() => notifyBooking(booking.id, "rescheduled"));
    return NextResponse.json(booking);
  } catch (error) {
    return handleError(error);
  }
}

/** DELETE /api/bookings/:id: cancel (the row is kept with status CANCELLED). Customer or provider. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { user, response } = await guard();
  if (response) return response;
  try {
    const booking = await cancelBooking(user.id, (await params).id, { admin: user.role === "ADMIN" });
    after(() => notifyBooking(booking.id, "cancelled", user.id));
    return NextResponse.json(booking);
  } catch (error) {
    return handleError(error);
  }
}
