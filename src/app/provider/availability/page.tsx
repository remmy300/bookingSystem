import type { Metadata } from "next";
import { Suspense } from "react";
import AvailabilityEditor from "@/components/AvailabilityEditor";
import SetupTabs from "@/components/SetupTabs";
import TimezoneChip from "@/components/TimezoneChip";
import { PageHeader, Skeleton } from "@/components/ui";
import { requireProvider } from "@/lib/auth";
import { getProviderAvailability, listTimeOff } from "@/lib/providerService";
import { prisma } from "@/lib/prisma";
import { rowsToWeek } from "@/lib/schedule";

export const metadata: Metadata = { title: "Availability" };

async function Availability() {
  const user = await requireProvider();
  const [rows, timeOff, profile] = await Promise.all([
    getProviderAvailability(user.id),
    listTimeOff(user.id),
    prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { timezone: true, name: true },
    }),
  ]);

  return (
    <AvailabilityEditor
      week={rowsToWeek(rows)}
      timezone={profile.timezone}
      providerName={profile.name}
      timeOff={timeOff.map((t) => ({
        id: t.id,
        startDate: t.startDate.toISOString().slice(0, 10),
        endDate: t.endDate.toISOString().slice(0, 10),
        reason: t.reason,
      }))}
    />
  );
}

export default function AvailabilityPage() {
  return (
    <>
      <PageHeader title="Services & availability" description="Set the hours customers can book you, plus breaks and days off." meta={<TimezoneChip />} />
      <div className="mb-6">
        <SetupTabs active="availability" />
      </div>
      <Suspense fallback={<Skeleton className="h-160" />}>
        <Availability />
      </Suspense>
    </>
  );
}
