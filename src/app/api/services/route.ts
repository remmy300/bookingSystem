import { NextResponse } from "next/server";
import { badRequest, guard, readJson } from "@/lib/http";
import { createService, listProviderServices } from "@/lib/providerService";
import { serviceSchema } from "@/schemas/provider";

/** GET /api/services: the signed-in provider's own services. */
export async function GET() {
  const { user, response } = await guard({ provider: true });
  if (response) return response;
  return NextResponse.json(await listProviderServices(user.id));
}

/** POST /api/services: create a service. */
export async function POST(request: Request) {
  const { user, response } = await guard({ provider: true });
  if (response) return response;

  const parsed = serviceSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error);

  return NextResponse.json(await createService(user.id, parsed.data), { status: 201 });
}
