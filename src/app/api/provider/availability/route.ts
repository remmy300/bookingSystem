import { NextResponse } from "next/server";
import { badRequest, guard, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getProviderAvailability, saveProviderSchedule } from "@/lib/providerService";
import { rowsToWeek } from "@/lib/schedule";
import { scheduleSchema } from "@/schemas/provider";

/** GET /api/provider/availability: weekly schedule + timezone. */
export async function GET() {
  const { user, response } = await guard({ provider: true });
  if (response) return response;
  const [rows, profile] = await Promise.all([
    getProviderAvailability(user.id),
    prisma.user.findUnique({ where: { id: user.id }, select: { timezone: true } }),
  ]);
  return NextResponse.json({ timezone: profile?.timezone, week: rowsToWeek(rows) });
}

/** PUT /api/provider/availability: replace the weekly schedule. */
export async function PUT(request: Request) {
  const { user, response } = await guard({ provider: true });
  if (response) return response;

  const parsed = scheduleSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error);

  await saveProviderSchedule(user.id, parsed.data.timezone, parsed.data.week);
  return NextResponse.json({ ok: true });
}
