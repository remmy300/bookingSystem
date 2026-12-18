import { after, NextResponse } from "next/server";
import { adminCreateBooking } from "@/lib/adminService";
import { badRequest, guard, handleError, readJson } from "@/lib/http";
import { notifyBooking } from "@/lib/notifications";
import { adminBookingSchema } from "@/schemas/admin";

/** POST /api/admin/bookings: an admin books a customer in by hand. 409 if the time is taken. */
export async function POST(request: Request) {
  const { response } = await guard({ admin: true });
  if (response) return response;

  const parsed = adminBookingSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error);

  try {
    const booking = await adminCreateBooking(parsed.data);
    after(() => notifyBooking(booking.id, "created"));
    return NextResponse.json(booking, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
