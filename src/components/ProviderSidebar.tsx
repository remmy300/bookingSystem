"use client";

import { Clock, LayoutDashboard, Scissors } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";

const links = [
  { href: "/provider", label: "Schedule", icon: LayoutDashboard },
  { href: "/provider/availability", label: "Availability & breaks", icon: Clock },
  { href: "/provider/services", label: "Services", icon: Scissors },
];

/** Studio console navigation, shown beside provider pages on wide screens. */
export default function ProviderSidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-56 shrink-0 lg:block">
      <div className="sticky top-24 rounded-xl border border-line bg-surface p-3">
        <p className="mb-3 px-2 text-xs font-semibold text-muted">Studio console</p>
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
      </div>
    </aside>
  );
}
