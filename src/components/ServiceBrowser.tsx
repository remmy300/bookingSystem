"use client";

import { Search, SearchX } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import QuickBook from "@/components/QuickBook";
import { Button, EmptyState, Input, Select, cn } from "@/components/ui";
import { formatDuration, formatPrice } from "@/lib/format";

export type BrowseService = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  currency: string;
  providerName: string;
  timeZone: string;
  cancellationHours: number;
  requiresApproval: boolean;
};

type Sort = "name" | "price" | "duration";
type Length = "all" | "short" | "medium" | "long";

const LENGTHS: { value: Length; label: string; test: (minutes: number) => boolean }[] = [
  { value: "all", label: "All", test: () => true },
  { value: "short", label: "Under 30 min", test: (m) => m < 30 },
  { value: "medium", label: "30–60 min", test: (m) => m >= 30 && m <= 60 },
  { value: "long", label: "Over 1 h", test: (m) => m > 60 },
];

export default function ServiceBrowser({ services }: { services: BrowseService[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("name");
  const [length, setLength] = useState<Length>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const fits = LENGTHS.find((l) => l.value === length)!.test;
    const matches = services.filter((s) => fits(s.durationMinutes) && (!q || `${s.name} ${s.providerName} ${s.description ?? ""}`.toLowerCase().includes(q)));
    return matches.sort((a, b) => (sort === "price" ? a.price - b.price : sort === "duration" ? a.durationMinutes - b.durationMinutes : a.name.localeCompare(b.name)));
  }, [services, query, sort, length]);

  // The panel follows the chosen card, or the first one still visible after searching.
  const selected = results.find((s) => s.id === selectedId) ?? results[0];

  function select(id: string) {
    setSelectedId(id);
    // On narrow screens the panel sits below the list, so bring it into view.
    if (!window.matchMedia("(min-width: 1024px)").matches) panel.current?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div>
      <section aria-label="Search and filter" className="mb-6 flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative lg:w-96">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search service or provider..."
            aria-label="Search services or providers"
            className="pl-9"
          />
        </div>
        <div role="group" aria-label="Filter by length" className="flex flex-wrap gap-1 rounded-lg border border-line bg-surface-2 p-1">
          {LENGTHS.map((l) => (
            <button
              key={l.value}
              type="button"
              aria-pressed={l.value === length}
              onClick={() => setLength(l.value)}
              className={cn("rounded-md px-3 py-1 text-xs font-semibold transition-colors", l.value === length ? "bg-surface text-brand shadow-sm" : "text-muted hover:text-fg")}
            >
              {l.label}
            </button>
          ))}
        </div>
        <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort services" className="lg:w-52">
          <option value="name">Sort: name</option>
          <option value="price">Price: low to high</option>
          <option value="duration">Shortest first</option>
        </Select>
      </section>

      {!selected ? (
        <EmptyState icon={<SearchX className="size-6" />} title="No matches">
          {query ? `Nothing matches “${query}”.` : "No services fit this filter."} Try a different word or filter.
        </EmptyState>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <section aria-label="Available services" className="grid gap-4 md:grid-cols-2 lg:col-span-8">
            {results.map((s) => {
              const active = s.id === selected.id;
              return (
                <article key={s.id} className={cn("flex h-full flex-col justify-between gap-4 rounded-xl border-2 bg-surface p-4", active ? "border-brand" : "border-line")}>
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-brand-soft font-headline font-semibold text-brand">
                          {s.providerName.charAt(0).toUpperCase()}
                        </span>
                        <p className="truncate text-xs font-semibold text-brand">{s.providerName}</p>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums">{formatPrice(s.price, s.currency)}</span>
                    </div>
                    <div>
                      <h2 className="font-sans font-semibold">{s.name}</h2>
                      <p className="mt-1 line-clamp-3 text-sm text-muted">{s.description ?? "No description provided."}</p>
                    </div>
                  </div>
                  <footer className="flex items-center justify-between gap-2 border-t border-line pt-2">
                    <span className="font-mono text-xs text-muted">
                      {formatDuration(s.durationMinutes)}
                      {s.requiresApproval && " · needs approval"}
                    </span>
                    <Button size="sm" variant={active ? "primary" : "secondary"} aria-pressed={active} aria-label={`Select ${s.name}`} onClick={() => select(s.id)}>
                      {active ? "Selected" : "Select"}
                    </Button>
                  </footer>
                </article>
              );
            })}
          </section>

          <div ref={panel} className="scroll-mt-24 lg:sticky lg:top-24 lg:col-span-4">
            <QuickBook key={selected.id} service={selected} />
          </div>
        </div>
      )}
    </div>
  );
}
