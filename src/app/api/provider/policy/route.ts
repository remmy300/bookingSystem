import { NextResponse } from "next/server";
import { badRequest, guard, readJson } from "@/lib/http";
import { setCancellationHours } from "@/lib/providerService";
import { policySchema } from "@/schemas/provider";

/** PUT /api/provider/policy {cancellationHours}: how long before the start customers can still cancel. */
export async function PUT(request: Request) {
  const { user, response } = await guard({ provider: true });
  if (response) return response;

  const parsed = policySchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error);

  await setCancellationHours(user.id, parsed.data.cancellationHours);
  return NextResponse.json({ ok: true });
}
