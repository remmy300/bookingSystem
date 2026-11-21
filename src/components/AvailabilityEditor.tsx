"use client";

import { CalendarOff, Coffee, Copy, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import TimezoneSelect from "@/components/TimezoneSelect";
import { Alert, Button, Card, EmptyState, Field, Input, cn } from "@/components/ui";
import { formatCalendarDate } from "@/lib/format";
import { DAY_NAMES, DEFAULT_BREAK, type DaySchedule } from "@/lib/schedule";

export type TimeOffItem = { id: string; startDate: string; endDate: string; reason: string | null };

function validateDay(d: DaySchedule): string | null {
  if (!d.isOpen) return null;
  if (d.start >= d.end) return "Closing time must be after opening time";
  if (d.breakStart !== null || d.breakEnd !== null) {
    if (!d.breakStart || !d.breakEnd || d.breakStart >= d.breakEnd) return "Break must end after it starts";
    if (d.breakStart <= d.start || d.breakEnd >= d.end) return "Break must sit inside working hours";
  }
  return null;
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", checked ? "bg-brand" : "bg-line")}
    >
      <span className={cn("absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform", checked && "translate-x-5")} />
    </button>
  );
}

function WeekEditor({ initialWeek, initialTimezone }: { initialWeek: DaySchedule[]; initialTimezone: string }) {
  const router = useRouter();
  const [week, setWeek] = useState(initialWeek);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const patch = (i: number, p: Partial<DaySchedule>) => {
    setMessage(null);
    setWeek((w) => w.map((d, idx) => (idx === i ? { ...d, ...p } : d)));
  };

  function copyFirstToWeekdays() {
    const src = week[0]; // Monday
    setMessage(null);
    setWeek((w) => w.map((d, i) => (i >= 1 && i <= 4 ? { ...src, dayOfWeek: d.dayOfWeek } : d)));
  }

  async function save() {
    const bad = week.map((d) => ({ d, e: validateDay(d) })).find((x) => x.e);
    if (bad) return setMessage({ tone: "danger", text: `${DAY_NAMES[bad.d.dayOfWeek]}: ${bad.e}` });

    setSaving(true);
    setMessage(null);
    const res = await fetch("/api/provider/availability", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timezone, week }),
    });
    setSaving(false);
    if (res.ok) {
      setMessage({ tone: "success", text: "Working hours saved. New bookings will follow this schedule." });
      router.refresh();
    } else {
      setMessage({ tone: "danger", text: (await res.json().catch(() => ({}))).error ?? "Couldn't save. Please try again." });
    }
  }

  const openDays = week.filter((d) => d.isOpen).length;

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <Field label="Timezone" hint="Hours below are in this timezone." className="w-full sm:w-80">
          <TimezoneSelect value={timezone} onChange={(tz) => { setTimezone(tz); setMessage(null); }} />
        </Field>
        <Button variant="secondary" size="sm" onClick={copyFirstToWeekdays}><Copy className="size-3.5" aria-hidden /> Copy Monday to Tue–Fri</Button>
      </div>

      <ul className="divide-y divide-line">
        {week.map((d, i) => {
          const error = validateDay(d);
          const name = DAY_NAMES[d.dayOfWeek];
          const hasBreak = d.breakStart !== null;
          return (
            <li key={d.dayOfWeek} className="py-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <div className="flex w-36 items-center gap-3">
                  <Switch checked={d.isOpen} onChange={(v) => patch(i, { isOpen: v })} label={`${name} open`} />
                  <span className={cn("font-medium", !d.isOpen && "text-muted")}>{name}</span>
                </div>

                {d.isOpen ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Input type="time" value={d.start} onChange={(e) => patch(i, { start: e.target.value })} aria-label={`${name} opens`} className="w-32" aria-invalid={!!error} />
                      <span className="text-muted">to</span>
                      <Input type="time" value={d.end} onChange={(e) => patch(i, { end: e.target.value })} aria-label={`${name} closes`} className="w-32" aria-invalid={!!error} />
                    </div>
                    {hasBreak ? (
                      <div className="flex items-center gap-2">
                        <Coffee className="size-4 shrink-0 text-muted" aria-hidden />
                        <span className="text-sm text-muted">Break</span>
                        <Input type="time" value={d.breakStart ?? ""} onChange={(e) => patch(i, { breakStart: e.target.value })} aria-label={`${name} break starts`} className="w-32" />
                        <span className="text-muted">to</span>
                        <Input type="time" value={d.breakEnd ?? ""} onChange={(e) => patch(i, { breakEnd: e.target.value })} aria-label={`${name} break ends`} className="w-32" />
                        <Button variant="ghost" size="sm" onClick={() => patch(i, { breakStart: null, breakEnd: null })} aria-label={`Remove ${name} break`}>
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => patch(i, { breakStart: DEFAULT_BREAK.start, breakEnd: DEFAULT_BREAK.end })}>
                        <Plus className="size-3.5" aria-hidden /> Add break
                      </Button>
                    )}
                  </div>
                ) : (
                  <span className="text-sm text-muted">Closed: no bookings</span>
                )}
              </div>
              {error && <p role="alert" className="mt-2 pl-0 text-sm font-medium text-danger sm:pl-40">{error}</p>}
            </li>
          );
        })}
      </ul>

      {openDays === 0 && <div className="mt-4"><Alert tone="info">All days are closed, so customers can&apos;t book you. Turn on at least one day.</Alert></div>}
      {message && <div className="mt-4"><Alert tone={message.tone}>{message.text}</Alert></div>}

      <div className="mt-6 flex justify-end">
        <Button size="lg" onClick={save} loading={saving}>Save working hours</Button>
      </div>
    </Card>
  );
}

function TimeOffManager({ items }: { items: TimeOffItem[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function add(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const startDate = String(f.get("startDate"));
    setPending(true);
    setError(null);
    const res = await fetch("/api/provider/time-off", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startDate, endDate: String(f.get("endDate") || startDate), reason: f.get("reason") }),
    });
    setPending(false);
    if (res.ok) {
      form.reset();
      router.refresh();
    } else setError((await res.json().catch(() => ({}))).error ?? "Couldn't add days off.");
  }

  async function remove(id: string) {
    setRemoving(id);
    await fetch(`/api/provider/time-off/${id}`, { method: "DELETE" });
    setRemoving(null);
    router.refresh();
  }

  return (
    <Card className="p-5 sm:p-6">
      <form onSubmit={add} className="grid gap-4 sm:grid-cols-[1fr_1fr_1.5fr_auto] sm:items-end">
        <Field label="From"><Input type="date" name="startDate" required /></Field>
        <Field label="To (optional)"><Input type="date" name="endDate" /></Field>
        <Field label="Reason (optional)"><Input name="reason" maxLength={100} placeholder="Public holiday, vacation…" /></Field>
        <Button type="submit" loading={pending}><Plus className="size-4" aria-hidden /> Add days off</Button>
      </form>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}

      <div className="mt-6">
        {items.length === 0 ? (
          <EmptyState icon={<CalendarOff className="size-6" />} title="No days off scheduled">Add holidays or vacation and customers won&apos;t be able to book those days.</EmptyState>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {items.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <p className="font-medium">
                    {formatCalendarDate(t.startDate)}
                    {t.endDate !== t.startDate && <> – {formatCalendarDate(t.endDate)}</>}
                  </p>
                  {t.reason && <p className="text-sm text-muted">{t.reason}</p>}
                </div>
                <Button variant="ghost" size="sm" loading={removing === t.id} onClick={() => remove(t.id)} aria-label="Remove days off">
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

export default function AvailabilityEditor({ week, timezone, timeOff }: { week: DaySchedule[]; timezone: string; timeOff: TimeOffItem[] }) {
  return (
    <div className="space-y-10">
      <section aria-labelledby="hours">
        <h2 id="hours" className="mb-1 text-xl font-semibold">Weekly hours</h2>
        <p className="mb-4 text-sm text-muted">When you&apos;re open. Add a break to block lunch or any gap in the day.</p>
        <WeekEditor initialWeek={week} initialTimezone={timezone} />
      </section>
      <section aria-labelledby="off">
        <h2 id="off" className="mb-1 text-xl font-semibold">Days off</h2>
        <p className="mb-4 text-sm text-muted">Block whole days for holidays or time away.</p>
        <TimeOffManager items={timeOff} />
      </section>
    </div>
  );
}
