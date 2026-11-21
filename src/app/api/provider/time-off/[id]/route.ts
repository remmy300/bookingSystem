import { NextResponse } from "next/server";
import { guard, handleError } from "@/lib/http";
import { removeTimeOff } from "@/lib/providerService";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, response } = await guard({ provider: true });
  if (response) return response;
  try {
    await removeTimeOff(user.id, (await params).id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
