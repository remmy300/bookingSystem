import "server-only";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { defaultRows } from "@/lib/schedule";
import { isValidTimeZone } from "@/lib/slots";
import { loginSchema } from "@/schemas/auth";

declare module "next-auth" {
  interface User {
    role?: Role;
  }
  interface Session {
    user: { id: string; role: Role; name?: string | null; email?: string | null };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    role?: Role;
  }
}

// Compared against when the email doesn't exist (or has no password), so "unknown email" and
// "wrong password" take the same time and can't be told apart by timing.
const DUMMY_HASH = "$2b$12$2NxH29yGRWnuMkGrq/dhKuQ/dSwPsU976W6qi3DtG7v6p2fCbsuBC";

/** The Google button is only shown when both credentials are configured. */
export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

/** Short-lived cookie that carries the role/timezone picked on /register through the Google redirect. */
export const SIGNUP_COOKIE = "booking.signup";

async function readSignupChoice(): Promise<{ role: Role; timezone?: string }> {
  try {
    const jar = await cookies();
    const raw = jar.get(SIGNUP_COOKIE)?.value;
    jar.delete(SIGNUP_COOKIE);
    const data = raw ? JSON.parse(raw) : {};
    return {
      // Never ADMIN: only CUSTOMER or PROVIDER can be chosen by the visitor.
      role: data.role === "PROVIDER" ? "PROVIDER" : "CUSTOMER",
      timezone: typeof data.timezone === "string" && isValidTimeZone(data.timezone) ? data.timezone : undefined,
    };
  } catch {
    return { role: "CUSTOMER" };
  }
}

export const { handlers, auth: authjs, signIn, signOut } = NextAuth({
  // Stateless signed JWT in an httpOnly cookie: no session table needed.
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/login" },
  // Cookies are shared across ports on localhost, so use an app-specific name. Otherwise another
  // Auth.js app (or an older secret) leaves a cookie we can't decrypt and every request logs JWTSessionError.
  cookies: {
    sessionToken: {
      name: "booking.session-token",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" },
    },
  },
  providers: [
    // Reads AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET from the environment.
    ...(googleEnabled ? [Google] : []),
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
        const ok = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);
        if (!user || !user.passwordHash || !ok) return null;

        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
  callbacks: {
    // Only accept Google accounts whose email Google has verified; we match accounts by email.
    signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      return profile?.email_verified === true && !!profile.email;
    },
    // `user`/`account` are only present at sign-in: copy the id and role into the token so they travel with the session.
    async jwt({ token, user, account, profile }) {
      if (account?.provider === "google" && profile?.email) {
        // Find the app's own user by email (linking to an existing account) or create one.
        const email = profile.email.toLowerCase();
        let dbUser = await prisma.user.findUnique({ where: { email } });
        if (!dbUser) {
          const choice = await readSignupChoice();
          dbUser = await prisma.user.create({
            data: {
              email,
              name: profile.name || email.split("@")[0],
              role: choice.role,
              ...(choice.timezone && { timezone: choice.timezone }),
              ...(choice.role === "PROVIDER" ? { Availability: { create: defaultRows() } } : {}),
            },
          });
        }
        token.sub = dbUser.id;
        token.role = dbUser.role;
      } else if (user?.role) {
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      session.user.role = token.role ?? "CUSTOMER";
      return session;
    },
  },
});

/**
 * Read the current session. Calling connection() first tells Next.js "this is request-time work";
 * without it, Auth.js generating a random value while Cache Components prerenders is flagged.
 */
export async function auth() {
  await connection();
  return authjs();
}

/** Providers and admins can manage services and schedules. */
export function canProvide(role: Role) {
  return role === "PROVIDER" || role === "ADMIN";
}

/**
 * Data Access Layer helpers for pages. Redirect instead of rendering when access is not allowed.
 * `next` sends the person back where they were headed after signing in.
 */
export async function requireUser(next?: string) {
  const session = await auth();
  if (!session?.user?.id) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return session.user;
}

/** Admins only. Everyone else is sent home. Admin is never self-serve: see `npm run make-admin`. */
export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (user.role !== "ADMIN") redirect("/");
  return user;
}

export async function requireProvider() {
  const user = await requireUser();
  if (!canProvide(user.role)) redirect("/");
  return user;
}
