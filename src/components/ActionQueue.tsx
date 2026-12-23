"use client";

import { Inbox } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BookingItem } from "@/components/BookingList";
import { ConfirmDialog } from "@/components/Dialog";
import { Alert, Button, Card, cn } from "@/components/ui";
import type { StatusAction } from "@/lib/bookingStatus";
import { formatTime } from "@/lib/format";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "CONFIRMED", label: "Confirmed" },
] as const;

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-warning-soft text-warning",
  CONFIRMED: "bg-success-soft text-success",
};

/** The day's bookings that still need a decision: confirm or decline, then complete or mark a no-show. */
export default function ActionQueue({ items, timeZone }: { items: BookingItem[]; timeZone: string }) {
  const router = useRouter();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [updating, setUpdating] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<BookingItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visible = items.filter((i) => filter === "all" || i.status === filter);

  async function act(id: string, action: Exclude<StatusAction, "cancel">) {
    setUpdating(`${id}:${action}`);
    setError(null);
    const res = await fetch(`/api/bookings/${id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? "Couldn't update. Please try again.");
    setUpdating(null);
    router.refresh();
  }

  async function cancel() {
    if (!cancelling) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/bookings/${cancelling.id}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok) {
      setCancelling(null);
      router.refresh();
    } else setError((await res.json().catch(() => ({}))).error ?? "Couldn't cancel. Please try again.");
  }

  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold">Action queue</h2>
        <span className="text-xs text-muted">Filter by status</span>
      </div>
      <div role="group" aria-label="Filter by status" className="mb-4 flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
              filter === f.key ? "border-brand bg-brand text-brand-fg" : "border-line bg-brand-soft text-muted hover:text-fg",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && !cancelling && <div className="mb-3"><Alert>{error}</Alert></div>}

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted">
          <Inbox className="size-6" aria-hidden />
          Nothing waiting on you.
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((b) => (
            <li key={b.id} className="rounded-lg border border-line bg-brand-soft p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">{b.otherName}</p>
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", STATUS_STYLE[b.status])}>
                  {b.status === "PENDING" ? "Pending" : "Confirmed"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted">
                {b.serviceName}
                {b.providerName && ` · ${b.providerName}`} · <span className="font-mono">{formatTime(b.startsAt, timeZone)}</span>
              </p>
              <div className="mt-3 flex gap-2">
                {b.actions.includes("confirm") && (
                  <Button size="sm" className="flex-1" loading={updating === `${b.id}:confirm`} onClick={() => act(b.id, "confirm")}>
                    Confirm
                  </Button>
                )}
                {b.actions.includes("complete") && (
                  <Button variant="secondary" size="sm" className="flex-1 bg-surface" loading={updating === `${b.id}:complete`} onClick={() => act(b.id, "complete")}>
                    Mark completed
                  </Button>
                )}
                {b.actions.includes("no_show") && (
                  <Button variant="danger" size="sm" className="bg-danger-soft text-danger shadow-none hover:bg-danger-soft hover:opacity-80" loading={updating === `${b.id}:no_show`} onClick={() => act(b.id, "no_show")}>
                    No-show
                  </Button>
                )}
                {b.actions.includes("cancel") && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="bg-surface"
                    onClick={() => {
                      setError(null);
                      setCancelling(b);
                    }}
                  >
                    {b.actions.includes("confirm") ? "Decline" : "Cancel"}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={!!cancelling}
        onClose={() => !busy && setCancelling(null)}
        onConfirm={cancel}
        loading={busy}
        error={error}
        title="Cancel this appointment?"
        description={
          cancelling
            ? `${cancelling.serviceName} with ${cancelling.otherName} will be cancelled and the time released. They will see it as cancelled.`
            : ""
        }
        confirmLabel="Yes, cancel it"
      />
    </Card>
  );
}
