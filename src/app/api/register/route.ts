import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { defaultRows } from "@/lib/schedule";
import { badRequest, readJson } from "@/lib/http";
import { registerSchema } from "@/schemas/auth";

export async function POST(request: Request) {
  const parsed = registerSchema.safeParse(await readJson(request));
  if (!parsed.success) return badRequest(parsed.error);

  const { name, email, password, role, timezone } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role,
        timezone,
        // New providers start with Mon-Fri 09:00-17:00 (lunch 12:00-13:00) so they can be booked immediately.
        ...(role === "PROVIDER" ? { Availability: { create: defaultRows() } } : {}),
      },
      select: { id: true, name: true, email: true, role: true },
    });
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "An account with this email already exists", errors: { email: ["Email already registered"] } },
        { status: 409 },
      );
    }
    throw error;
  }
}
