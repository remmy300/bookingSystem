import { Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import ServiceBrowser from "@/components/ServiceBrowser";
import { EmptyState, Skeleton, buttonClass } from "@/components/ui";
import { listActiveServices } from "@/lib/providerService";

export const metadata: Metadata = { title: "Book a service" };

async function Catalogue() {
  const services = await listActiveServices();

  if (services.length === 0) {
    return (
      <EmptyState
        icon={<Store className="size-6" />}
        title="No services yet"
        action={
          <Link href="/register" className={buttonClass()}>
            Become a provider
          </Link>
        }
      >
        Providers haven&apos;t listed anything yet. Check back soon, or list your own services.
      </EmptyState>
    );
  }

  return (
    <ServiceBrowser
      services={services.map((s) => ({
        id: s.id,
        name: s.name,
        description: s.description,
        durationMinutes: s.durationMinutes,
        price: s.price,
        currency: s.currency,
        providerName: s.provider.name,
        timeZone: s.provider.timezone,
        cancellationHours: s.provider.cancellationHours,
        requiresApproval: s.requiresApproval,
      }))}
    />
  );
}

export default function Home() {
  return (
    <>
      <div className="mb-6">
        <h1 className="text-balance text-[28px] font-bold leading-[34px] tracking-tight lg:text-4xl">Book your next session</h1>
        <p className="mt-1 max-w-prose text-pretty text-muted">
          Browse local specialists and pick from open times shown in your own timezone.
        </p>
      </div>
      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-56" />
            ))}
          </div>
        }
      >
        <Catalogue />
      </Suspense>
    </>
  );
}
