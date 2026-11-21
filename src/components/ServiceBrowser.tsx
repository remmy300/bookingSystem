"use client";

import { ArrowRight, Clock, Search, SearchX, User } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState, Input, buttonClass } from "@/components/ui";
import { formatDuration, formatPrice } from "@/lib/format";

export type BrowseService = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  currency: string;
  providerName: string;
};

export default function ServiceBrowser({ services }: { services: BrowseService[] }) {
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return services;
    return services.filter((s) => `${s.name} ${s.providerName} ${s.description ?? ""}`.toLowerCase().includes(q));
  }, [services, query]);

  return (
    <div>
      <div className="relative mb-6 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search services or providers"
          aria-label="Search services or providers"
          className="pl-9 focus:border-line! focus:ring-0! focus:outline-none! focus-visible:outline-none!"
        />
      </div>

      {results.length === 0 ? (
        <EmptyState icon={<SearchX className="size-6" />} title="No matches">
          Nothing matches “{query}”. Try a different word.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((s) => (
            <li key={s.id} className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-sm transition-shadow hover:shadow-md">
              <h3 className="text-lg font-semibold tracking-tight">{s.name}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><User className="size-3.5" aria-hidden /> {s.providerName}</p>
              <p className="mt-3 line-clamp-3 flex-1 text-sm text-muted">{s.description ?? "No description provided."}</p>
              <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
                <div>
                  <p className="text-lg font-semibold">{formatPrice(s.price, s.currency)}</p>
                  <p className="flex items-center gap-1 text-xs text-muted"><Clock className="size-3" aria-hidden /> {formatDuration(s.durationMinutes)}</p>
                </div>
                <Link href={`/book/${s.id}`} className={buttonClass({ size: "sm" })}>
                  Book <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
