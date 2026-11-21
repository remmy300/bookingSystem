import {
  CalendarCheck,
  CalendarDays,
  MousePointerClick,
  Store,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import ServiceBrowser from "@/components/ServiceBrowser";
import { EmptyState, Skeleton, buttonClass } from "@/components/ui";
import { listActiveServices } from "@/lib/providerService";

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
        Providers haven&apos;t listed anything yet. Check back soon, or list
        your own services.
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
      }))}
    />
  );
}

const steps = [
  {
    icon: Store,
    title: "Choose a service",
    text: "Browse what's on offer and see price and duration upfront.",
  },
  {
    icon: CalendarDays,
    title: "Pick a date and time",
    text: "Only genuinely free slots are shown, in the provider's timezone.",
  },
  {
    icon: MousePointerClick,
    title: "Confirm in one click",
    text: "Instant confirmation. Cancel or reschedule any time before it starts.",
  },
];

export default function Home() {
  return (
    <div className="space-y-14">
      <section className="rounded-3xl border border-white/10 bg-hero px-6 py-12 text-white sm:px-12 sm:py-16">
        <div className="max-w-2xl">
          <p className="mb-3 items-center w-auto gap-2 rounded-full bg-white/15 px-3  py-3 text-sm font-medium">
            Instant, conflict-free booking
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
            Book the right time, first time.
          </h1>
          <p className="mt-4 text-lg opacity-90">
            Find a service, choose a slot that&apos;s really free, and confirm
            in seconds. No back-and-forth, no double bookings.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#services"
              className="inline-flex h-12 items-center rounded-lg bg-white/65 px-6 font-medium text-neutral-900 shadow-sm hover:bg-white/90"
            >
              Browse services
            </a>
            <Link
              href="/register"
              className="inline-flex h-12 items-center rounded-lg border border-white/40 px-6 font-medium hover:bg-white/10"
            >
              Offer your services
            </Link>
          </div>
        </div>
      </section>

      <section id="services" className="scroll-mt-24">
        <h2 className="mb-1 text-2xl font-semibold tracking-tight">
          Available services
        </h2>
        <p className="mb-6 text-muted">Pick one to see open times.</p>
        <Suspense
          fallback={
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-56" />
              ))}
            </div>
          }
        >
          <Catalogue />
        </Suspense>
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="mb-6 text-2xl font-semibold tracking-tight">
          How it works
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <li
              key={title}
              className="rounded-2xl border border-line bg-surface p-5"
            >
              <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Icon className="size-5" aria-hidden />
              </div>
              <h3 className="font-semibold">
                {i + 1}. {title}
              </h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
