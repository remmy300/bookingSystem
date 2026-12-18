import Link from "next/link";
import { cn } from "@/components/ui";

/** Sign in / Create account switcher. Keeps the post-login destination when you change tabs. */
export default function AuthTabs({ active, next }: { active: "login" | "register"; next: string }) {
  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  const tabs = [
    { id: "login", label: "Sign in" },
    { id: "register", label: "Create account" },
  ];

  return (
    <nav aria-label="Authentication mode" className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface-2 p-1">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={`/${t.id}${query}`}
          aria-current={active === t.id ? "page" : undefined}
          className={cn(
            "rounded-lg border py-1 text-center text-xs font-semibold",
            active === t.id ? "border-line bg-surface text-brand" : "border-transparent text-muted hover:text-fg",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
