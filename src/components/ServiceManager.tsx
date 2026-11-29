"use client";

import { Archive, Clock, Pencil, Plus, RotateCcw, Scissors, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog, Dialog } from "@/components/Dialog";
import { Alert, Badge, Button, EmptyState, Field, Input, Select, Textarea, cn } from "@/components/ui";
import { formatDuration, formatPrice } from "@/lib/format";

export type ManagedService = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  currency: string;
  isActive: boolean;
  requiresApproval: boolean;
  bookingCount: number;
};

const DURATIONS = [15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 480];
const CURRENCIES = ["KES", "USD", "EUR", "GBP"];

function ServiceForm({ initial, onDone }: { initial: ManagedService | null; onDone: () => void }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});
  const durations = initial && !DURATIONS.includes(initial.durationMinutes) ? [...DURATIONS, initial.durationMinutes].sort((a, b) => a - b) : DURATIONS;

  async function onSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    setFieldErrors({});

    const res = await fetch(initial ? `/api/services/${initial.id}` : "/api/services", {
      method: initial ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: f.get("name"),
        description: f.get("description"),
        durationMinutes: f.get("durationMinutes"),
        price: f.get("price"),
        currency: f.get("currency"),
        requiresApproval: f.get("requiresApproval") === "on",
      }),
    });
    setPending(false);

    if (res.ok) {
      router.refresh();
      onDone();
      return;
    }
    const data = await res.json().catch(() => ({}));
    setFieldErrors(data.errors ?? {});
    setError(data.errors && Object.keys(data.errors).length ? null : (data.error ?? "Couldn't save. Please try again."));
  }

  const err = (k: string) => fieldErrors[k]?.[0];

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Alert>{error}</Alert>}
      <Field label="Service name" error={err("name")}>
        <Input name="name" required defaultValue={initial?.name} placeholder="e.g. Deep tissue massage" autoFocus aria-invalid={!!err("name")} />
      </Field>
      <Field label="Description" hint="Optional. What does the customer get?" error={err("description")}>
        <Textarea name="description" defaultValue={initial?.description ?? ""} maxLength={500} rows={3} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Duration" error={err("durationMinutes")}>
          <Select name="durationMinutes" defaultValue={initial?.durationMinutes ?? 60}>
            {durations.map((d) => <option key={d} value={d}>{formatDuration(d)}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <Field label="Price" error={err("price")}>
            <Input name="price" type="number" min={0} step={1} required defaultValue={initial?.price ?? ""} placeholder="1500" inputMode="numeric" aria-invalid={!!err("price")} />
          </Field>
          <Field label="Currency">
            <Select name="currency" defaultValue={initial?.currency ?? "KES"}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
        </div>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="requiresApproval" defaultChecked={initial?.requiresApproval} className="mt-0.5 size-4 accent-brand" />
        <span>
          <span className="font-medium">Approve each booking myself</span>
          <span className="block text-muted">New requests wait for you to confirm them. The time is held meanwhile.</span>
        </span>
      </label>
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>Cancel</Button>
        <Button type="submit" loading={pending}>{initial ? "Save changes" : "Add service"}</Button>
      </div>
    </form>
  );
}

export default function ServiceManager({ services }: { services: ManagedService[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<ManagedService | "new" | null>(null);
  const [deleting, setDeleting] = useState<ManagedService | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setActive(s: ManagedService, isActive: boolean) {
    setBusy(s.id);
    setError(null);
    const res = await fetch(`/api/services/${s.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive }) });
    setBusy(null);
    if (res.ok) router.refresh();
    else setError("Couldn't update the service. Please try again.");
  }

  async function remove() {
    if (!deleting) return;
    setBusy(deleting.id);
    setError(null);
    const res = await fetch(`/api/services/${deleting.id}`, { method: "DELETE" });
    setBusy(null);
    if (res.ok) {
      setDeleting(null);
      router.refresh();
    } else setError("Couldn't delete the service. Please try again.");
  }

  return (
    <div>
      <div className="mb-6 flex justify-end">
        <Button onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden /> Add service</Button>
      </div>

      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      {services.length === 0 ? (
        <EmptyState icon={<Scissors className="size-6" />} title="Add your first service" action={<Button onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden /> Add service</Button>}>
          Customers can only book what you list. Set a name, duration and price to get started.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {services.map((s) => (
            <li key={s.id} className={cn("flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:flex-row sm:items-center", !s.isActive && "opacity-70")}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{s.name}</h3>
                  {s.isActive ? <Badge tone="success">Live</Badge> : <Badge>Archived</Badge>}
                  {s.requiresApproval && <Badge tone="warning">Needs approval</Badge>}
                </div>
                {s.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{s.description}</p>}
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                  <span className="flex items-center gap-1"><Clock className="size-3.5" aria-hidden /> {formatDuration(s.durationMinutes)}</span>
                  <span className="font-medium text-fg">{formatPrice(s.price, s.currency)}</span>
                  <span>{s.bookingCount} {s.bookingCount === 1 ? "booking" : "bookings"}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => setEditing(s)}><Pencil className="size-3.5" aria-hidden /> Edit</Button>
                {s.isActive ? (
                  <Button variant="secondary" size="sm" loading={busy === s.id} onClick={() => setActive(s, false)}><Archive className="size-3.5" aria-hidden /> Archive</Button>
                ) : (
                  <Button variant="secondary" size="sm" loading={busy === s.id} onClick={() => setActive(s, true)}><RotateCcw className="size-3.5" aria-hidden /> Restore</Button>
                )}
                <Button variant="ghost" size="sm" className="text-danger hover:text-danger" onClick={() => { setError(null); setDeleting(s); }} aria-label={`Delete ${s.name}`}>
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add a service" : "Edit service"}
        description={editing === "new" ? "It goes live for customers as soon as you save." : undefined}
      >
        {editing !== null && <ServiceForm initial={editing === "new" ? null : editing} onDone={() => setEditing(null)} />}
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={!!deleting && busy === deleting.id}
        title="Delete this service?"
        description={
          deleting && deleting.bookingCount > 0
            ? `"${deleting.name}" has ${deleting.bookingCount} past or upcoming booking(s), so it will be archived instead of deleted. Existing bookings stay intact.`
            : `"${deleting?.name}" will be removed permanently.`
        }
        confirmLabel={deleting && deleting.bookingCount > 0 ? "Archive it" : "Delete it"}
        cancelLabel="Keep it"
      />
    </div>
  );
}
