// Trigger the reminder job by hand (the site must be running):
//   npm run reminders
// In production, have a scheduler call GET /api/cron/reminders hourly instead (see README).
const base = (process.env.APP_URL || "http://localhost:3001").replace(/\/$/, "");
if (!process.env.CRON_SECRET) {
  console.error("CRON_SECRET is missing from .env");
  process.exit(1);
}
const res = await fetch(`${base}/api/cron/reminders`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
console.log(res.status, await res.text());
process.exit(res.ok ? 0 : 1);
