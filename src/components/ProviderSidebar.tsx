"use client";

import { CalendarDays, Clock, Scissors } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";

export type ConsoleUser = { name: string; role: "CUSTOMER" | "PROVIDER" | "ADMIN" };

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

/** Studio console navigation, shown beside provider and admin pages on wide screens. */
export default function ProviderSidebar({ user }: { user: ConsoleUser }) {
  const pathname = usePathname();
  const links = [
    { href: user.role === "ADMIN" ? "/admin" : "/provider", label: "Schedule", icon: CalendarDays },
    { href: "/provider/availability", label: "Availability & breaks", icon: Clock },
    { href: "/provider/services", label: "Services", icon: Scissors },
  ];

  return (
    <aside className="hidden w-60 shrink-0 lg:block">
      <div className="sticky top-24 flex min-h-[30rem] flex-col rounded-xl border border-line bg-surface p-3">
        <div className="mb-4 flex items-center gap-3 px-1 pt-1">
          <span aria-hidden className="flex size-9 items-center justify-center rounded-lg bg-brand font-headline text-base text-brand-fg">
            B
          </span>
          <div className="leading-tight">
            <p className="font-semibold">Bookly</p>
            <p className="text-xs text-muted">Studio Console</p>
          </div>
        </div>

        <nav aria-label="Studio console" className="flex flex-col gap-1">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-2 py-2 text-sm font-semibold",
                pathname === href ? "border-line bg-brand-soft text-brand" : "border-transparent text-muted hover:text-fg",
              )}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto flex items-center gap-2 border-t border-line px-1 pt-3">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-hover text-xs font-semibold text-brand-fg">
            {initials(user.name)}
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-xs font-semibold">{user.name}</p>
            <p className="text-xs text-muted">{user.role === "ADMIN" ? "Admin" : "Provider"}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
