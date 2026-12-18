import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { auth, canProvide } from "@/lib/auth";
import { BookingError, type BookingErrorCode } from "@/lib/bookingService";

const STATUS: Record<BookingErrorCode, number> = {
  NOT_FOUND: 404,
  CONFLICT: 409,
  NOT_ACTIVE: 409,
  INVALID_SLOT: 422,
  SELF_BOOKING: 422,
  PAST: 422,
  POLICY: 403,
};

/** Maps a domain error to a JSON response; rethrows anything unexpected (-> 500). */
export function handleError(error: unknown) {
  if (error instanceof BookingError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: STATUS[error.code] },
    );
  }
  throw error;
}

export const unauthorized = () =>
  NextResponse.json({ error: "Please sign in" }, { status: 401 });
export const forbidden = () =>
  NextResponse.json(
    { error: "You don't have access to this" },
    { status: 403 },
  );

export function badRequest(error: ZodError) {
  const fields = error.flatten().fieldErrors;
  const first = Object.values(fields).flat()[0] ?? "Invalid request";
  return NextResponse.json({ error: first, errors: fields }, { status: 400 });
}

export async function getSessionUser() {
  const session = await auth();
  return session?.user?.id ? session.user : null;
}

export type GuardResult =
  | {
      user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;
      response?: undefined;
    }
  | { user?: undefined; response: NextResponse };

/** Route-handler guard. `provider: true` also requires PROVIDER or ADMIN; `admin: true` requires ADMIN. */
export async function guard(
  options: { provider?: boolean; admin?: boolean } = {},
): Promise<GuardResult> {
  const user = await getSessionUser();
  if (!user) return { response: unauthorized() };
  if (options.provider && !canProvide(user.role))
    return { response: forbidden() };
  if (options.admin && user.role !== "ADMIN") return { response: forbidden() };
  return { user };
}

export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => null);
}
