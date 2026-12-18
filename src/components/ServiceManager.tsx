"use client";

import { Archive, Pencil, Plus, RotateCcw, Scissors, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ConfirmDialog, Dialog } from "@/components/Dialog";
import SetupTabs from "@/components/SetupTabs";
import { Alert, Badge, Button, EmptyState, Field, Input, Select, Textarea, cn } from "@/components/ui";
import { formatDuration, formatPrice } from "@/lib/format";
import { validate } from "@/lib/validate";
import { serviceSchema } from "@/schemas/provider";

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
    setError(null);
    setFieldErrors({});

    const values = {
      name: f.get("name"),
      description: f.get("description"),
      durationMinutes: f.get("durationMinutes"),
      price: f.get("price"),
      currency: f.get("currency"),
      requiresApproval: f.get("requiresApproval") === "on",
    };
    // Same schema the API uses.
    const check = validate(serviceSchema, values);
    if (!check.ok) return setFieldErrors(check.errors);
    setPending(true);

    const res = await fetch(initial ? `/api/services/${initial.id}` : "/api/services", {
      method: initial ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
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

export default function ServiceManager({ services, providerName, aside }: { services: ManagedService[]; providerName: string; aside: ReactNode }) {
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <SetupTabs active="services" serviceCount={services.length} />
        <Button onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden /> Add service</Button>
      </div>

      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <div className="xl:col-span-8">
      {services.length === 0 ? (
        <EmptyState icon={<Scissors className="size-6" />} title="Add your first service" action={<Button onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden /> Add service</Button>}>
          Customers can only book what you list. Set a name, duration and price to get started.
        </EmptyState>
      ) : (
        <ul className="space-y-2">
          {services.map((s) => (
            <li key={s.id} className={cn("flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-4", !s.isActive && "opacity-70")}>
              <div className="flex min-w-0 flex-1 basis-64 items-center gap-4">
                <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-brand-soft font-headline font-semibold text-brand">
                  {s.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{s.name}</h3>
                    {s.isActive ? <Badge tone="success">Live</Badge> : <Badge>Archived</Badge>}
                    {s.requiresApproval && <Badge tone="warning">Needs approval</Badge>}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">
                    {s.description ? `${s.description} · ` : ""}{providerName} · {s.bookingCount} {s.bookingCount === 1 ? "booking" : "bookings"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right tabular-nums">
                  <p className="font-semibold">{formatPrice(s.price, s.currency)}</p>
                  <p className="font-mono text-xs text-muted">{formatDuration(s.durationMinutes)}</p>
                </div>
                <div className="flex gap-1">
                  <Button variant="secondary" size="sm" onClick={() => setEditing(s)}><Pencil className="size-3.5" aria-hidden /> Edit</Button>
                  {s.isActive ? (
                    <Button variant="ghost" size="sm" loading={busy === s.id} onClick={() => setActive(s, false)} aria-label={`Archive ${s.name}`} title="Archive"><Archive className="size-4" aria-hidden /></Button>
                  ) : (
                    <Button variant="ghost" size="sm" loading={busy === s.id} onClick={() => setActive(s, true)} aria-label={`Restore ${s.name}`} title="Restore"><RotateCcw className="size-4" aria-hidden /></Button>
                  )}
                  <Button variant="ghost" size="sm" className="text-danger hover:text-danger" onClick={() => { setError(null); setDeleting(s); }} aria-label={`Delete ${s.name}`} title="Delete">
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      </div>
      <div className="xl:col-span-4">{aside}</div>
      </div>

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
