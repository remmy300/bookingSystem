"use server";

import { AuthError } from "next-auth";
import { cookies } from "next/headers";
import { SIGNUP_COOKIE, canProvide, signIn, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isValidTimeZone } from "@/lib/slots";

export type LoginState = { error?: string };

/** Only same-site paths are accepted as a post-login destination (blocks open redirects). */
function safeNext(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  return value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/\\")
    ? value
    : null;
}

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();

  // Default landing page depends on the role: providers go to their dashboard.
  const user = await prisma.user.findUnique({
    where: { email },
    select: { role: true },
  });
  const fallback = user && canProvide(user.role) ? "/provider" : "/";

  try {
    await signIn("credentials", {
      email,
      password: formData.get("password"),
      redirectTo: safeNext(formData.get("next")) ?? fallback,
    });
  } catch (error) {
    if (error instanceof AuthError)
      return {
        error: "That email and password don't match. Please try again.",
      };
    throw error;
  }
  return {};
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}

export async function googleAction(formData: FormData) {
  const role = formData.get("role");
  if (role === "CUSTOMER" || role === "PROVIDER") {
    const tz = String(formData.get("timezone") ?? "");
    (await cookies()).set(
      SIGNUP_COOKIE,
      JSON.stringify({ role, timezone: isValidTimeZone(tz) ? tz : undefined }),
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 600,
        secure: process.env.NODE_ENV === "production",
      },
    );
  }
  await signIn("google", {
    redirectTo:
      safeNext(formData.get("next")) ??
      (role === "PROVIDER" ? "/provider" : "/"),
  });
}
