import { prisma } from "@/lib/prisma";
import { weekToRows, type DaySchedule } from "@/lib/schedule";
import { BookingError } from "@/lib/bookingService";
import type { ServiceInput, TimeOffInput } from "@/schemas/provider";

/* ----------------------------- public catalogue ---------------------------- */

export function listActiveServices() {
  return prisma.service.findMany({
    where: { isActive: true },
    orderBy: [{ name: "asc" }],
    include: { provider: { select: { name: true, timezone: true, cancellationHours: true } } },
  });
}

export function getActiveService(id: string) {
  return prisma.service.findFirst({
    where: { id, isActive: true },
    include: { provider: { select: { id: true, name: true, timezone: true, cancellationHours: true } } },
  });
}

/* services  */

export function listProviderServices(providerId: string) {
  return prisma.service.findMany({
    where: { providerId },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { _count: { select: { bookings: true } } },
  });
}

export function createService(providerId: string, input: ServiceInput) {
  return prisma.service.create({ data: { ...input, providerId } });
}

async function ownedService(providerId: string, id: string) {
  const service = await prisma.service.findFirst({
    where: { id, providerId },
    include: { _count: { select: { bookings: true } } },
  });
  if (!service) throw new BookingError("Service not found", "NOT_FOUND");
  return service;
}

export async function updateService(
  providerId: string,
  id: string,
  data: Partial<ServiceInput> & { isActive?: boolean },
) {
  await ownedService(providerId, id);
  return prisma.service.update({ where: { id }, data });
}

/** Delete if it has never been booked; otherwise archive so booking history stays intact. */
export async function removeService(providerId: string, id: string) {
  const service = await ownedService(providerId, id);
  if (service._count.bookings > 0) {
    await prisma.service.update({ where: { id }, data: { isActive: false } });
    return { archived: true };
  }
  await prisma.service.delete({ where: { id } });
  return { archived: false };
}

export function setCancellationHours(providerId: string, cancellationHours: number) {
  return prisma.user.update({ where: { id: providerId }, data: { cancellationHours } });
}

/* ------------------------------- availability ------------------------------ */

export function getProviderAvailability(providerId: string) {
  return prisma.availability.findMany({
    where: { providerId },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
}

/** Replace the whole weekly schedule (and timezone) atomically. */
export async function saveProviderSchedule(
  providerId: string,
  timezone: string,
  week: DaySchedule[],
) {
  const rows = weekToRows(week);
  await prisma.$transaction([
    prisma.user.update({ where: { id: providerId }, data: { timezone } }),
    prisma.availability.deleteMany({ where: { providerId } }),
    prisma.availability.createMany({
      data: rows.map((r) => ({ ...r, providerId })),
    }),
  ]);
}

/* --------------------------------- time off -------------------------------- */

export function listTimeOff(providerId: string) {
  return prisma.timeOff.findMany({
    where: { providerId },
    orderBy: { startDate: "asc" },
  });
}

export function addTimeOff(providerId: string, input: TimeOffInput) {
  return prisma.timeOff.create({
    data: {
      providerId,
      startDate: new Date(`${input.startDate}T00:00:00Z`),
      endDate: new Date(`${input.endDate}T00:00:00Z`),
      reason: input.reason,
    },
  });
}

export async function removeTimeOff(providerId: string, id: string) {
  const { count } = await prisma.timeOff.deleteMany({
    where: { id, providerId },
  });
  if (count === 0) throw new BookingError("Not found", "NOT_FOUND");
}
