"use client";

import { useSyncExternalStore } from "react";
import { Select } from "@/components/ui";

const subscribe = () => () => {};

/** Browser-detected zone, or null on the server / if the browser doesn't know it. */
export function useDetectedTimeZone(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
      } catch {
        return null;
      }
    },
    () => null,
  );
}

let cachedZones: string[] | null = null;
function browserZones(): string[] {
  if (!cachedZones) {
    try {
      cachedZones = (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone");
    } catch {
      cachedZones = []; // older browser: the dropdown just shows the current value
    }
  }
  return cachedZones;
}
const serverZones: string[] = [];

/**
 * Timezone dropdown. The full list only exists in the browser; useSyncExternalStore renders the
 * short server list first and swaps in the full one after hydration, so markup never mismatches.
 */
export default function TimezoneSelect({ value, onChange, id }: { value: string; onChange: (tz: string) => void; id?: string }) {
  const all = useSyncExternalStore(subscribe, browserZones, () => serverZones);
  const zones = all.includes(value) ? all : [value, ...all];

  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {zones.map((z) => (
        <option key={z} value={z}>{z.replaceAll("_", " ")}</option>
      ))}
    </Select>
  );
}
