"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { formatTime, timeZoneLabel } from "@/lib/format";
import { validate, type FieldErrors } from "@/lib/validate";
import { adminBookingSchema } from "@/schemas/admin";

export type AdminService = { id: string; name: string; providerName: string };

type Loaded = { key: string; slots: string[]; timeZone: string; failed: boolean };

function Form({ services, defaultDate, onDone }: { services: AdminService[]; defaultDate: string; onDone: () => void }) {
  const router = useRouter();
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [date, setDate] = useState(defaultDate);
  const [startsAt, setStartsAt] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // Open start times for that service and day (provider's own timezone, like their working hours).
  const key = `${serviceId}|${date}`;
  useEffect(() => {
    if (!serviceId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const ctrl = new AbortController();
    fetch(`/api/services/${serviceId}/availability?month=${date.slice(0, 7)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("load"))))
      .then((d: { timeZone: string; days: Record<string, string[]> }) =>
        setLoaded({ key, slots: d.days[date] ?? [], timeZone: d.timeZone, failed: false }),
      )
      .catch((e: Error) => {
        if (e.name !== "AbortError") setLoaded({ key, slots: [], timeZone: "UTC", failed: true });
      });
    return () => ctrl.abort();
  }, [serviceId, date, key]);

  const ready = loaded?.key === key ? loaded : null; // anything else is stale or still loading
  const chosen = ready?.slots.includes(startsAt) ? startsAt : "";

  async function onSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(null);
    setFieldErrors({});

    const values = {
      serviceId,
      startsAt: chosen,
      customerName: f.get("customerName"),
      customerEmail: f.get("customerEmail"),
      notes: f.get("notes"),
    };
    const check = validate(adminBookingSchema, values); // same schema the API uses
    if (!check.ok) return setFieldErrors(check.errors);

    setPending(true);
    const res = await fetch("/api/admin/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    setPending(false);
    if (res.ok) {
      router.refresh();
      return onDone();
    }
    const data = await res.json().catch(() => ({}));
    setFieldErrors(data.errors ?? {});
    setError(data.errors && Object.keys(data.errors).length ? null : (data.error ?? "Couldn't create the booking."));
    if (res.status === 409) setLoaded(null); // the time was taken: reload the list
  }

  const err = (k: string) => fieldErrors[k]?.[0];

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Alert>{error}</Alert>}
      <Field label="Service" error={err("serviceId")}>
        <Select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
          {services.map((s) => (
            <option key={s.id} value={s.id}>{s.name} · {s.providerName}</option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field
          label="Time"
          error={err("startsAt")}
          hint={ready && !ready.failed && ready.slots.length === 0 ? "No free times that day." : ready?.failed ? "Couldn't load times." : undefined}
        >
          <Select value={chosen} onChange={(e) => setStartsAt(e.target.value)} disabled={!ready || ready.slots.length === 0}>
            <option value="">{ready ? "Choose a time" : "Loading…"}</option>
            {ready?.slots.map((iso) => (
              <option key={iso} value={iso}>{formatTime(iso, ready.timeZone)} {timeZoneLabel(ready.timeZone, new Date(iso))}</option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Customer name" error={err("customerName")}>
          <Input name="customerName" autoComplete="off" aria-invalid={!!err("customerName")} />
        </Field>
        <Field label="Customer email" error={err("customerEmail")} hint="Gets the confirmation. An account is created if they have none.">
          <Input name="customerEmail" type="email" autoComplete="off" aria-invalid={!!err("customerEmail")} />
        </Field>
      </div>
      <Field label="Notes (optional)" error={err("notes")}>
        <Textarea name="notes" maxLength={500} rows={2} />
      </Field>
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>Cancel</Button>
        <Button type="submit" loading={pending}>Create booking</Button>
      </div>
    </form>
  );
}

export default function AdminBookingButton({ services, defaultDate }: { services: AdminService[]; defaultDate: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={services.length === 0}>
        <Plus className="size-4" aria-hidden /> New booking
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="New booking" description="Book a customer in by hand. It is confirmed straight away.">
        <Form services={services} defaultDate={defaultDate} onDone={() => setOpen(false)} />
      </Dialog>
    </>
  );
}
