"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Card, Field, Select } from "@/components/ui";
import { NOTICE_HOURS_OPTIONS } from "@/lib/bookingStatus";

export default function PolicyEditor({ initialHours }: { initialHours: number }) {
  const router = useRouter();
  const [hours, setHours] = useState(initialHours);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  async function save() {
    setSaving(true);
    setMessage(null);
    const res = await fetch("/api/provider/policy", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cancellationHours: hours }),
    });
    setSaving(false);
    if (res.ok) {
      setMessage({ tone: "success", text: "Policy saved." });
      router.refresh();
    } else setMessage({ tone: "danger", text: (await res.json().catch(() => ({}))).error ?? "Couldn't save. Please try again." });
  }

  return (
    <Card className="p-4">
      <h2 className="mb-3 font-semibold">Booking rules</h2>
      <div className="space-y-3">
        <Field label="Customers can cancel or change up to">
          <Select value={hours} onChange={(e) => { setHours(Number(e.target.value)); setMessage(null); }}>
            {NOTICE_HOURS_OPTIONS.map((h) => (
              <option key={h} value={h}>{h === 0 ? "Any time before it starts" : `${h} hours before the start`}</option>
            ))}
          </Select>
        </Field>
        <Button onClick={save} loading={saving}>Save policy</Button>
      </div>
      <p className="mt-3 text-sm text-muted">After that, customers must contact you. You can always cancel a booking yourself.</p>
      {message && <div className="mt-4"><Alert tone={message.tone}>{message.text}</Alert></div>}
    </Card>
  );
}
