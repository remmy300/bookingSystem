import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendDueReminders } from "@/lib/notifications";

/**
 * GET /api/cron/reminders: email everyone whose confirmed booking starts within 24 hours.
 * Call it on a schedule (hourly is plenty) with the header `Authorization: Bearer <CRON_SECRET>`.
 * Vercel Cron sends exactly that header when CRON_SECRET is set.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set on the server" }, { status: 503 });

  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  // Constant-time comparison, so the secret can't be guessed from response timing.
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json(await sendDueReminders());
}
