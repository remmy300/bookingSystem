import type { Metadata } from "next";
import { Suspense } from "react";
import PolicyEditor from "@/components/PolicyEditor";
import ServiceManager from "@/components/ServiceManager";
import TimezoneChip from "@/components/TimezoneChip";
import { PageHeader, Skeleton } from "@/components/ui";
import { requireProvider } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listProviderServices } from "@/lib/providerService";

export const metadata: Metadata = { title: "Services" };

async function Services() {
  const user = await requireProvider();
  const [services, profile] = await Promise.all([
    listProviderServices(user.id),
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { name: true, cancellationHours: true } }),
  ]);
  return (
    <ServiceManager
      providerName={profile.name}
      aside={<PolicyEditor initialHours={profile.cancellationHours} />}
      services={services.map((s) => ({
        id: s.id,
        name: s.name,
        description: s.description,
        durationMinutes: s.durationMinutes,
        price: s.price,
        currency: s.currency,
        isActive: s.isActive,
        requiresApproval: s.requiresApproval,
        bookingCount: s._count.bookings,
      }))}
    />
  );
}

export default function ServicesPage() {
  return (
    <>
      <PageHeader title="Services & availability" description="What customers can book: name, duration and price." meta={<TimezoneChip />} />
      <Suspense fallback={<div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}>
        <Services />
      </Suspense>
    </>
  );
}
