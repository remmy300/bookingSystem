import { NextResponse } from "next/server";
import { connection } from "next/server";
import { badRequest, handleError } from "@/lib/http";
import { getMonthAvailability } from "@/lib/bookingService";
import { monthSchema } from "@/schemas/booking";

type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/services/:id/availability?month=2026-11[&excludeBookingId=...]
 * Open start times for the month, grouped by local date. Public: it contains no customer data,
 * so people can browse times before signing in.
 */
export async function GET(request: Request, { params }: Ctx) {
  await connection(); // depends on "now", so never prerender
  const search = new URL(request.url).searchParams;

  const month = monthSchema.safeParse(search.get("month"));
  if (!month.success) return badRequest(month.error);

  try {
    return NextResponse.json(
      await getMonthAvailability((await params).id, month.data, search.get("excludeBookingId") ?? undefined),
    );
  } catch (error) {
    return handleError(error);
  }
}
