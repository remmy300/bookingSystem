import { NextResponse } from "next/server";
import { badRequest, guard, handleError, readJson } from "@/lib/http";
import { removeService, updateService } from "@/lib/providerService";
import { servicePatchSchema } from "@/schemas/provider";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/services/:id: edit, or archive/restore with { isActive }. */
export async function PATCH(request: Request, { params }: Ctx) {
  const { user, response } = await guard({ provider: true });
  if (response) return response;

  const parsed = servicePatchSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error);

  try {
    return NextResponse.json(await updateService(user.id, (await params).id, parsed.data));
  } catch (error) {
    return handleError(error);
  }
}

/** DELETE /api/services/:id: removes it, or archives it if it already has bookings. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { user, response } = await guard({ provider: true });
  if (response) return response;
  try {
    return NextResponse.json(await removeService(user.id, (await params).id));
  } catch (error) {
    return handleError(error);
  }
}
