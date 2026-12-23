"use client";

import { Clock } from "lucide-react";
import { useDetectedTimeZone } from "@/components/TimezoneSelect";
import { cn } from "@/components/ui";
import { timeZoneLabel } from "@/lib/format";

/** "UTC-8" / "UTC+3" / "UTC" for the zone right now. */
function utcOffset(timeZone: string) {
  const name =
    new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "longOffset" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value ?? "";
  return name.replace("GMT", "UTC") || "UTC";
}

/** Small pill showing the viewer's own timezone, e.g. "PST · UTC-8". Renders nothing until the browser reports it. */
export default function TimezoneChip({ className, zone }: { className?: string; zone?: string }) {
  const detected = useDetectedTimeZone();
  const tz = zone ?? detected;
  if (!tz) return null;
  return (
    <span title={tz} className={cn("inline-flex items-center gap-1.5 rounded-full border border-line bg-brand-soft px-3 py-1 font-mono text-xs text-muted", className)}>
      <Clock className="size-3.5" aria-hidden />
      {timeZoneLabel(tz)} · {utcOffset(tz)}
    </span>
  );
}
