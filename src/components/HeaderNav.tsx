"use client";

import { CalendarCheck, CalendarDays, LayoutDashboard, LogOut, Menu, Scissors, Clock, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { logoutAction } from "@/app/(auth)/actions";
import { buttonClass, cn } from "@/components/ui";

type NavUser = { name: string; role: "CUSTOMER" | "PROVIDER" | "ADMIN" } | null;
type NavItem = { href: string; label: string; icon: ReactNode; match?: (path: string) => boolean };

function itemsFor(user: NavUser): NavItem[] {
  const browse: NavItem = { href: "/", label: "Browse", icon: <CalendarDays className="size-4" />, match: (p) => p === "/" || p.startsWith("/book") };
  if (!user) return [browse];

  const mine: NavItem = { href: "/bookings", label: "My bookings", icon: <CalendarCheck className="size-4" />, match: (p) => p.startsWith("/bookings") };
  if (user.role === "CUSTOMER") return [browse, mine];

  return [
    { href: "/provider", label: "Dashboard", icon: <LayoutDashboard className="size-4" />, match: (p) => p === "/provider" },
    { href: "/provider/services", label: "Services", icon: <Scissors className="size-4" />, match: (p) => p.startsWith("/provider/services") },
    { href: "/provider/availability", label: "Availability", icon: <Clock className="size-4" />, match: (p) => p.startsWith("/provider/availability") },
    mine,
  ];
}

/** "Jane Wanjiru" -> "JW", "jane" -> "J". Uses the first and last word so middle names are skipped. */
function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export function HeaderSkeleton() {
  return <div aria-hidden className="h-16 border-b border-line bg-surface" />;
}

export default function HeaderNav({ user }: { user: NavUser }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = itemsFor(user);

  const link = (item: NavItem) => {
    const active = item.match ? item.match(pathname) : pathname === item.href;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setOpen(false)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
          active ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface-2 hover:text-fg",
        )}
      >
        {item.icon}
        {item.label}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-brand-fg">
            <CalendarCheck className="size-5" aria-hidden />
          </span>
          Bookly
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">{items.map(link)}</nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <span className="flex items-center gap-2">
                <span
                  title={user.name}
                  role="img"
                  aria-label={`Signed in as ${user.name}`}
                  className="flex size-9 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand"
                >
                  {initials(user.name)}
                </span>
                {user.role !== "CUSTOMER" && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">{user.role === "ADMIN" ? "Admin" : "Provider"}</span>}
              </span>
              <form action={logoutAction}>
                <button className={buttonClass({ variant: "secondary", size: "sm" })}>
                  <LogOut className="size-4" aria-hidden /> Sign out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonClass({ variant: "ghost", size: "sm" })}>Sign in</Link>
              <Link href="/register" className={buttonClass({ size: "sm" })}>Get started</Link>
            </>
          )}
        </div>

        <button
          className="rounded-lg p-2 text-muted hover:bg-surface-2 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-line bg-surface px-4 py-3 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-1">{items.map(link)}</nav>
          <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
            {user ? (
              <>
                <p className="px-3 text-sm text-muted">Signed in as {user.name}</p>
                <form action={logoutAction}>
                  <button className={buttonClass({ variant: "secondary", full: true })}>Sign out</button>
                </form>
              </>
            ) : (
              <>
                <Link href="/login" onClick={() => setOpen(false)} className={buttonClass({ variant: "secondary", full: true })}>Sign in</Link>
                <Link href="/register" onClick={() => setOpen(false)} className={buttonClass({ full: true })}>Get started</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
