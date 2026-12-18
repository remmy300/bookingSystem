"use client";

import {
  CalendarOff,
  CalendarPlus,
  CalendarX2,
  Clock,
  StickyNote,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/Dialog";
import { useDetectedTimeZone } from "@/components/TimezoneSelect";
import { Alert, Badge, Button, EmptyState, buttonClass, cn } from "@/components/ui";
import type { BookingStatus } from "@/generated/prisma/enums";
import type { Action, StatusAction } from "@/lib/bookingStatus";
import { formatPrice, formatTimeRange, timeZoneLabel } from "@/lib/format";

export type BookingItem = {
  id: string;
  startsAt: string;
  endsAt: string;
  bucket: "upcoming" | "past" | "cancelled";
  status: BookingStatus;
  actions: Action[];
  /** Notice window (hours) that is currently blocking this customer, if any. */
  locked?: number;
  providerName?: string;
  serviceName: string;

  otherName: string;
  otherEmail?: string;
  timeZone: string;
  price: number;
  currency: string;
  notes: string | null;
};

const tabs = [
  { key: "upcoming", label: "Upcoming" },
  { key: "past", label: "Past" },
  { key: "cancelled", label: "Cancelled" },
] as const;

function StatusBadge({ status, bucket }: Pick<BookingItem, "status" | "bucket">) {
  switch (status) {
    case "PENDING":
      return bucket === "past" ? <Badge>Expired</Badge> : <Badge tone="warning">Awaiting approval</Badge>;
    case "CONFIRMED":
      return <Badge tone="success">Confirmed</Badge>;
    case "COMPLETED":
      return <Badge>Completed</Badge>;
    case "NO_SHOW":
      return <Badge tone="danger">No-show</Badge>;
    case "CANCELLED":
      return <Badge tone="danger">Cancelled</Badge>;
  }
}

function DateBlock({
  iso,
  timeZone,
  muted,
}: {
  iso: string;
  timeZone: string;
  muted: boolean;
}) {
  const d = new Date(iso);
  const month = new Intl.DateTimeFormat("en", {
    timeZone,
    month: "short",
  }).format(d);
  const day = new Intl.DateTimeFormat("en", {
    timeZone,
    day: "numeric",
  }).format(d);
  const weekday = new Intl.DateTimeFormat("en", {
    timeZone,
    weekday: "short",
  }).format(d);
  return (
    <div
      className={cn(
        "flex size-16 shrink-0 flex-col items-center justify-center rounded-xl",
        muted ? "bg-surface-2 text-muted" : "bg-brand-soft text-brand",
      )}
    >
      <span className="text-xs font-medium uppercase">{month}</span>
      <span className="text-2xl font-semibold leading-none">{day}</span>
      <span className="text-[10px] uppercase opacity-70">{weekday}</span>
    </div>
  );
}

export default function BookingList({
  items,
  perspective,
  showAll = false,
}: {
  /** One flat list in time order, without the Upcoming/Past/Cancelled tabs. */
  showAll?: boolean;
  items: BookingItem[];
  perspective: "customer" | "provider" | "admin";
}) {
  const router = useRouter();
  const detected = useDetectedTimeZone(); // the viewer's own timezone, once the browser has told us
  const [tab, setTab] = useState<(typeof tabs)[number]["key"]>("upcoming");
  const [cancelling, setCancelling] = useState<BookingItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      upcoming: 0,
      past: 0,
      cancelled: 0,
      ...Object.fromEntries(
        tabs.map((t) => [
          t.key,
          items.filter((i) => i.bucket === t.key).length,
        ]),
      ),
    }),
    [items],
  );

  const visible = useMemo(() => {
    if (showAll) return [...items].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const list = items.filter((i) => i.bucket === tab);

    return list.sort((a, b) =>
      tab === "upcoming"
        ? a.startsAt.localeCompare(b.startsAt)
        : b.startsAt.localeCompare(a.startsAt),
    );
  }, [items, tab, showAll]);

  const [updating, setUpdating] = useState<string | null>(null);

  /** Confirm, completed, no-show. */
  async function act(id: string, action: Exclude<StatusAction, "cancel">) {
    setUpdating(`${id}:${action}`);
    setError(null);
    const res = await fetch(`/api/bookings/${id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!res.ok)
      setError(
        (await res.json().catch(() => ({}))).error ??
          "Couldn't update. Please try again.",
      );
    setUpdating(null);
    router.refresh();
  }

  async function cancel() {
    if (!cancelling) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/bookings/${cancelling.id}`, {
      method: "DELETE",
    });
    setBusy(false);
    if (res.ok) {
      setCancelling(null);
      router.refresh();
      return;
    }
    setError(
      (await res.json().catch(() => ({}))).error ??
        "Couldn't cancel. Please try again.",
    );
  }

  return (
    <div>
      {!showAll && (
      <div
        role="tablist"
        aria-label="Booking status"
        className="mb-6 inline-flex rounded-xl border border-line bg-surface p-1"
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "rounded-lg px-4 py-1.5 text-sm font-medium transition-colors",
              tab === t.key
                ? "bg-brand text-brand-fg shadow-sm"
                : "text-muted hover:text-fg",
            )}
          >
            {t.label} <span className="ml-1 opacity-70">{counts[t.key]}</span>
          </button>
        ))}
      </div>
      )}

      {error && !cancelling && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {visible.length === 0 ? (
        showAll ? (
          <EmptyState icon={<CalendarOff className="size-6" />} title="No bookings on this day" />
        ) : tab === "upcoming" ? (
          <EmptyState
            icon={<CalendarPlus className="size-6" />}
            title={
              perspective === "customer"
                ? "No upcoming bookings"
                : "No upcoming appointments"
            }
            action={
              perspective === "customer" ? (
                <Link href="/" className={buttonClass()}>
                  Browse services
                </Link>
              ) : undefined
            }
          >
            {perspective === "customer"
              ? "When you book a service it will show up here."
              : "New appointments appear here as customers book you."}
          </EmptyState>
        ) : (
          <EmptyState
            icon={
              tab === "cancelled" ? (
                <CalendarX2 className="size-6" />
              ) : (
                <CalendarOff className="size-6" />
              )
            }
            title={`No ${tab} bookings`}
          />
        )
      ) : (
        <ul className="space-y-3">
          {visible.map((b) => (
            <li
              key={b.id}
              className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="flex flex-1 gap-4">
                <DateBlock
                  iso={b.startsAt}
                  timeZone={detected ?? b.timeZone}
                  muted={b.bucket !== "upcoming"}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{b.serviceName}</h3>
                    <StatusBadge status={b.status} bucket={b.bucket} />
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                    <Clock className="size-3.5" aria-hidden />{" "}
                    {formatTimeRange(b.startsAt, b.endsAt, detected ?? b.timeZone)} ·{" "}
                    {timeZoneLabel(detected ?? b.timeZone, new Date(b.startsAt))}
                    {detected && detected !== b.timeZone && (
                      <span className="opacity-70">
                        {" "}
                        ({formatTimeRange(b.startsAt, b.endsAt, b.timeZone)} {timeZoneLabel(b.timeZone, new Date(b.startsAt))} for the provider)
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                    <User className="size-3.5" aria-hidden /> {b.otherName}
                    {b.providerName && <span>· with {b.providerName}</span>}
                    {b.otherEmail && (
                      <span className="truncate">· {b.otherEmail}</span>
                    )}
                    <span>· {formatPrice(b.price, b.currency)}</span>
                  </p>
                  {b.notes && (
                    <p className="mt-1.5 flex items-start gap-1.5 text-sm text-muted">
                      <StickyNote
                        className="mt-0.5 size-3.5 shrink-0"
                        aria-hidden
                      />{" "}
                      {b.notes}
                    </p>
                  )}
                </div>
              </div>

              {b.actions.length > 0 && (
                <div className="flex gap-2 sm:flex-col sm:items-stretch">
                  {b.actions.includes("confirm") && (
                    <Button
                      size="sm"
                      className="flex-1"
                      loading={updating === `${b.id}:confirm`}
                      onClick={() => act(b.id, "confirm")}
                    >
                      Confirm
                    </Button>
                  )}
                  {b.actions.includes("complete") && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      loading={updating === `${b.id}:complete`}
                      onClick={() => act(b.id, "complete")}
                    >
                      Mark completed
                    </Button>
                  )}
                  {b.actions.includes("no_show") && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="flex-1"
                      loading={updating === `${b.id}:no_show`}
                      onClick={() => act(b.id, "no_show")}
                    >
                      No-show
                    </Button>
                  )}
                  {perspective === "customer" && b.actions.includes("reschedule") && (
                    <Link
                      href={`/bookings/${b.id}/reschedule`}
                      className={cn(
                        buttonClass({ variant: "secondary", size: "sm" }),
                        "flex-1",
                      )}
                    >
                      Reschedule
                    </Link>
                  )}
                  {b.actions.includes("cancel") && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="flex-1 text-danger hover:text-danger"
                      onClick={() => {
                        setError(null);
                        setCancelling(b);
                      }}
                    >
                      {b.actions.includes("confirm") ? "Decline" : "Cancel"}
                    </Button>
                  )}
                </div>
              )}
              {b.locked && (
                <p className="text-xs text-muted sm:max-w-44">
                  Changes close {b.locked} h before the start. Contact {b.otherName} to change it.
                </p>
              )}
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
        title={
          perspective === "customer"
            ? "Cancel this booking?"
            : "Cancel this appointment?"
        }
        description={
          cancelling
            ? perspective === "customer"
              ? `${cancelling.serviceName} with ${cancelling.otherName} will be cancelled and the time released.`
              : `${cancelling.serviceName} with ${cancelling.otherName} will be cancelled and the time released. They will see it as cancelled.`
            : ""
        }
        confirmLabel="Yes, cancel it"
      />
    </div>
  );
}
