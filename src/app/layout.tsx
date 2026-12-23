import type { Metadata } from "next";
import { Instrument_Sans, Plus_Jakarta_Sans, Spline_Sans_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import Header from "@/components/Header";
import { HeaderSkeleton } from "@/components/HeaderNav";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });
const spline = Spline_Sans_Mono({ subsets: ["latin"], variable: "--font-spline" });

export const metadata: Metadata = {
  title: { default: "Bookly: book services in seconds", template: "%s · Bookly" },
  description: "Find a service, pick a time that works, and confirm instantly. No double bookings, ever.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${instrument.variable} ${spline.variable}`}>
      <body className="flex min-h-screen flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-fg">
          Skip to content
        </a>
        {/* Header reads the session (request-time), so it streams in behind a boundary. */}
        <Suspense fallback={<HeaderSkeleton />}>
          <Header />
        </Suspense>
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
          {children}
        </main>
        <footer className="border-t border-line bg-surface">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <p className="font-semibold">Bookly</p>
              <p className="text-sm text-muted">Simple, conflict-free scheduling.</p>
            </div>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              <Link href="/#services" className="hover:text-brand">Browse services</Link>
              <Link href="/bookings" className="hover:text-brand">My bookings</Link>
              <Link href="/register" className="hover:text-brand">Become a provider</Link>
            </nav>
          </div>
          <p className="border-t border-line py-4 text-center text-xs text-muted">
            © Bookly. All rights reserved.
          </p>
        </footer>
      </body>
    </html>
  );
}
