import Link from "next/link";
import { cn } from "@/components/ui";

/** Switches between the services catalog and working hours. */
export default function SetupTabs({ active, serviceCount }: { active: "services" | "availability"; serviceCount?: number }) {
  const tabs = [
    { id: "services", label: serviceCount === undefined ? "Services catalog" : `Services catalog (${serviceCount})` },
    { id: "availability", label: "Working hours & breaks" },
  ];

  return (
    <nav aria-label="Setup sections" className="inline-flex gap-1 rounded-xl border border-line bg-surface-2 p-1">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={`/provider/${t.id}`}
          aria-current={active === t.id ? "page" : undefined}
          className={cn(
            "rounded-lg border px-4 py-1 text-xs font-semibold",
            active === t.id ? "border-line bg-surface text-brand" : "border-transparent text-muted hover:text-fg",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
