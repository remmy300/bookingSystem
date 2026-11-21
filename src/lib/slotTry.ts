import { generateSlots, dayOfWeek } from "./slots";

const date = "2026-11-20";
console.log("Weekday:", dayOfWeek(date)); // 5 = Friday

const slots = generateSlots({
  date,
  rules: [{ startTime: "09:00", endTime: "12:00" }],
  bookings: [
    {
      startsAt: new Date("2026-11-20T10:00:00+03:00"),
      endsAt: new Date("2026-11-20T11:00:00+03:00"),
    },
  ],
  durationMinutes: 60,
  now: new Date("2026-11-19T00:00:00+03:00"),
});

console.log(
  slots.map((s) =>
    s.toLocaleTimeString("en-GB", { timeZone: "Africa/Nairobi" }),
  ),
);
