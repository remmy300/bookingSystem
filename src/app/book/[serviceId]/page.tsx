import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import BookingFlow from "@/components/BookingFlow";
import { Skeleton } from "@/components/ui";
import { auth } from "@/lib/auth";
import { getActiveService } from "@/lib/providerService";

export const metadata: Metadata = { title: "Book a service" };

async function Flow({
  params,
  searchParams,
}: {
  params: Promise<{ serviceId: string }>;
  searchParams: Promise<{ start?: string }>;
}) {
  const [{ serviceId }, { start }, session] = await Promise.all([
    params,
    searchParams,
    auth(),
  ]);

  const service = await getActiveService(serviceId);
  if (!service) notFound();

  // `start` restores a slot chosen before signing in. Ignore anything that isn't a real date.
  const initialStart =
    start && !Number.isNaN(Date.parse(start))
      ? new Date(start).toISOString()
      : undefined;

  return (
    <BookingFlow
      mode="create"
      signedIn={!!session?.user}
      timeZone={service.provider.timezone}
      initialStart={initialStart}
      requiresApproval={service.requiresApproval}
      cancellationHours={service.provider.cancellationHours}
      service={{
        id: service.id,
        name: service.name,
        description: service.description,
        durationMinutes: service.durationMinutes,
        price: service.price,
        currency: service.currency,
        providerName: service.provider.name,
      }}
    />
  );
}

export default function BookPage(props: {
  params: Promise<{ serviceId: string }>;
  searchParams: Promise<{ start?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <Skeleton className="h-80" />
          <Skeleton className="h-112" />
        </div>
      }
    >
      <Flow params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
