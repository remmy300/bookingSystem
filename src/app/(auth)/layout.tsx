import type { ReactNode } from "react";

// Shared frame for the sign-in and register screens: brand panel on the left, form on the right.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-4xl overflow-hidden rounded-xl border border-line bg-surface lg:grid-cols-12">
      <section className="flex flex-col justify-between gap-6 border-b border-line bg-brand-soft p-6 lg:col-span-5 lg:border-b-0 lg:border-r lg:p-8">
        <div className="flex items-center gap-2">
          <span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-brand font-headline text-brand-fg">B</span>
          <span className="font-headline text-lg font-semibold">Bookly</span>
        </div>
        <div>
          <h1 className="text-balance text-[28px] font-semibold leading-[34px] tracking-tight">One place for local salons, studios, and clinics.</h1>
          <p className="mt-2 text-pretty text-sm text-muted">Book appointments in your local time, or set your hours and get booked.</p>
        </div>
        <p className="border-t border-line pt-4 text-xs text-muted">Only genuinely free times are shown, so there are no double bookings.</p>
      </section>
      <section className="p-6 lg:col-span-7 lg:p-8">{children}</section>
    </div>
  );
}
