import type { Metadata } from "next";
import { Suspense } from "react";
import ServiceManager from "@/components/ServiceManager";
import { PageHeader, Skeleton } from "@/components/ui";
import { requireProvider } from "@/lib/auth";
import { listProviderServices } from "@/lib/providerService";

export const metadata: Metadata = { title: "Services" };

async function Services() {
  const user = await requireProvider();
  const services = await listProviderServices(user.id);
  return (
    <ServiceManager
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
      <PageHeader title="Services" description="What customers can book: name, duration and price." />
      <Suspense fallback={<div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}>
        <Services />
      </Suspense>
    </>
  );
}
