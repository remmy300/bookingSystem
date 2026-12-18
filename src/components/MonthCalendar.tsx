import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/components/ui";

function shiftMonth(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * A month grid with the number of bookings on each day. Server-rendered: every day is a plain link
 * (`?month=...&date=...`), so the selected day lives in the URL and works with back/forward and sharing.
 */
export default function MonthCalendar({
  month,
  selected,
  today,
  counts,
}: {
  month: string;
  selected: string;
  today: string;
  counts: Record<string, number>;
}) {
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday first
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const title = new Intl.DateTimeFormat("en", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(Date.UTC(y, m - 1, 1)));
  const href = (mo: string, date?: string) => `/admin?month=${mo}${date ? `&date=${date}` : ""}`;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <div className="flex gap-1">
          <Link href={href(shiftMonth(month, -1))} aria-label="Previous month" className="rounded-lg p-2 text-muted hover:bg-surface-2">
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
          <Link href={href(shiftMonth(month, 1))} aria-label="Next month" className="rounded-lg p-2 text-muted hover:bg-surface-2">
            <ChevronRight className="size-5" aria-hidden />
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-1 text-xs font-medium text-muted">{d}</div>
        ))}
        {Array.from({ length: lead }, (_, i) => <div key={`b${i}`} />)}
        {Array.from({ length }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, "0")}`;
          const count = counts[date] ?? 0;
          const isSelected = date === selected;
          return (
            <Link
              key={date}
              href={href(month, date)}
              aria-current={isSelected ? "date" : undefined}
              aria-label={`${date}, ${count} ${count === 1 ? "booking" : "bookings"}`}
              className={cn(
                "flex aspect-square flex-col items-center justify-center rounded-lg text-sm font-medium transition-colors",
                isSelected ? "bg-brand text-brand-fg shadow-sm" : "hover:bg-surface-2",
                date === today && !isSelected && "ring-1 ring-brand",
              )}
            >
              {i + 1}
              {count > 0 && (
                <span className={cn("mt-0.5 rounded-full px-1.5 text-[10px] leading-4", isSelected ? "bg-white/25" : "bg-brand-soft text-brand")}>
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
