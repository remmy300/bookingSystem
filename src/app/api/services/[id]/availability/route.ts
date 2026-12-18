import { NextResponse } from "next/server";
import { connection } from "next/server";
import { badRequest, handleError } from "@/lib/http";
import { getMonthAvailability } from "@/lib/bookingService";
import { isValidTimeZone } from "@/lib/timezone";
import { monthSchema } from "@/schemas/booking";

type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/services/:id/availability?month=2026-11[&tz=America/New_York][&excludeBookingId=...]
 * Open start times for the month, grouped by calendar day in `tz` (default: the provider's timezone). Public: it contains no customer data,
 * so people can browse times before signing in.
 */
export async function GET(request: Request, { params }: Ctx) {
  await connection(); // depends on "now", so never prerender
  const search = new URL(request.url).searchParams;

  const month = monthSchema.safeParse(search.get("month"));
  if (!month.success) return badRequest(month.error);

  const tz = search.get("tz");
  const viewerTz = tz && isValidTimeZone(tz) ? tz : undefined; // an unknown zone just falls back to the provider's

  try {
    return NextResponse.json(
      await getMonthAvailability((await params).id, month.data, search.get("excludeBookingId") ?? undefined, viewerTz),
    );
  } catch (error) {
    return handleError(error);
  }
}
