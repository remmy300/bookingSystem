import { Prisma } from "@/generated/prisma/client";
import { createBooking } from "@/lib/bookingService";
import { prisma } from "@/lib/prisma";
import type { AdminBookingInput } from "@/schemas/admin";

/** Services an admin can book on someone's behalf. */
export function listBookableServices() {
  return prisma.service.findMany({
    where: { isActive: true },
    orderBy: [{ name: "asc" }],
    include: { provider: { select: { id: true, name: true } } },
  });
}

/**
 * Book a customer in by hand. If nobody has that email yet, an account is created for them without a
 * password (they can sign in with Google, or register with the same email later... see README).
 * It goes through the same checks as an online booking, so staff can't double-book either, and it is
 * confirmed straight away even if the service normally needs approval.
 */
export async function adminCreateBooking(input: AdminBookingInput) {
  let customer = await prisma.user.findUnique({ where: { email: input.customerEmail } });
  if (!customer) {
    try {
      customer = await prisma.user.create({ data: { email: input.customerEmail, name: input.customerName } });
    } catch (error) {
      // Someone created it between our lookup and insert: use theirs.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      customer = await prisma.user.findUniqueOrThrow({ where: { email: input.customerEmail } });
    }
  }
  return createBooking(
    customer.id,
    { serviceId: input.serviceId, startsAt: input.startsAt, notes: input.notes },
    { confirmed: true },
  );
}
