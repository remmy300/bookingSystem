import { NextResponse } from "next/server";
import { badRequest, guard, readJson } from "@/lib/http";
import { addTimeOff, listTimeOff } from "@/lib/providerService";
import { timeOffSchema } from "@/schemas/provider";

export async function GET() {
  const { user, response } = await guard({ provider: true });
  if (response) return response;
  return NextResponse.json(await listTimeOff(user.id));
}

/** POST /api/provider/time-off  { startDate, endDate, reason? }: block whole days. */
export async function POST(request: Request) {
  const { user, response } = await guard({ provider: true });
  if (response) return response;

  const parsed = timeOffSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error);

  try {
    return NextResponse.json(await addTimeOff(user.id, parsed.data), { status: 201 });
  } catch (error) {
    console.error("Could not save time off", error);
    return NextResponse.json({ error: "Couldn't save the days off. Please try again." }, { status: 500 });
  }
}
