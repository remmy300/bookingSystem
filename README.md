# Bookly: booking system

Next.js 16 (App Router, Cache Components) · Prisma 6 · PostgreSQL 16 · Auth.js v5 · Zod · Tailwind 4

Customers pick a service, a date and a time, and confirm. Providers publish services and their working hours.
A booking can never double-book a provider, even under concurrent requests.

## Run it

```bash
cp .env.example .env      # set real values (AUTH_SECRET: openssl rand -base64 32)
npm install               # also runs `prisma generate`
npm run db:up             # Postgres in Docker (port 5433)
npm run db:migrate        # apply migrations
npm run db:seed           # demo provider + 3 services (safe to re-run)
npm run dev               # http://localhost:3000
npm test                  # slot-engine unit tests
```

Demo provider (local dev only): `demo.provider@example.com` / `password123`.
Register a normal account at `/register` to try the customer side.

## What's in the MVP

| Feature | Where |
| --- | --- |
| Sign up, login, logout, roles (customer / provider / admin) | `src/lib/auth.ts`, `src/app/(auth)/` |
| Services: name, description, duration, price (create, edit, archive, delete) | `/provider/services` |
| Availability: weekly hours, breaks, days off, timezone | `/provider/availability` |
| Booking flow: service → date → time → confirm (signed-out users can browse first) | `/book/[serviceId]` |
| Double-booking prevention | `src/lib/bookingService.ts` + DB constraint |
| My bookings: view, cancel, reschedule | `/bookings` |
| Provider dashboard: today / next 7 days, cancel appointments | `/provider` |

## Sign in with Google (optional)

1. In Google Cloud Console → APIs & Services → Credentials, create an **OAuth client ID** (Web application).
2. Add the redirect URI `http://localhost:3000/api/auth/callback/google` (and your production domain's equivalent).
3. Put the client ID and secret in `.env` as `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`, then restart `npm run dev`.

The "Continue with Google" button appears on `/login` and `/register` only when both are set. A Google account with a verified email
signs into the existing account with that email, or creates one (role chosen on `/register`, otherwise customer).

## Booking statuses

```
PENDING ──confirm──► CONFIRMED ──(after it starts)──► COMPLETED ⇄ NO_SHOW
   └────────cancel───────┴──► CANCELLED
```

A service with "Approve each booking myself" creates `PENDING` bookings (the slot is held); others are `CONFIRMED` at once.
The rules live in `src/lib/bookingStatus.ts`. Providers use `POST /api/bookings/:id/status` with `{action: "confirm" | "complete" | "no_show"}`;
cancelling or declining is `DELETE /api/bookings/:id`.

## Email notifications (Resend)

Set `RESEND_API_KEY` in `.env` (see `.env.example` for `EMAIL_FROM`, `APP_URL` and `CRON_SECRET`).

| Event | Customer | Provider |
| --- | --- | --- |
| Booked (or requested) | yes | yes |
| Provider approves | yes | |
| Rescheduled | yes | yes |
| Reminder, 24 hours before | yes | |
| Cancelled or declined | yes | yes |

Templates: `src/lib/email/templates.ts`. Sending: `src/lib/notifications.ts`, scheduled with `after()` from the API routes,
so a mail failure never fails a booking; it is logged as `[email] ...` in the server terminal.
Each person gets times in their own timezone.

**Check that Resend works:** `npm run email:test -- you@example.com`. Until you verify a domain in Resend, use the email
address of your Resend account (or `delivered@resend.dev`, Resend's sandbox inbox). Delivery status: https://resend.com/emails.

### Reminders

`GET /api/cron/reminders` emails every confirmed booking that starts within 24 hours and hasn't had a reminder yet.
It needs `CRON_SECRET` in `.env` and the header `Authorization: Bearer <CRON_SECRET>`. Run it hourly:

- Locally, by hand: `npm run reminders` (site must be running).
- Windows Task Scheduler / cron: call that URL with the header every hour.
- Vercel: add a cron in `vercel.json` (`{"crons":[{"path":"/api/cron/reminders","schedule":"0 * * * *"}]}`; hourly needs a paid plan).

Running it more often than needed is harmless: each booking is claimed first, so nobody is emailed twice.

## Cancellation policy

Each provider sets how late customers may cancel or reschedule a **confirmed** booking (default 24 hours; "Availability" page).
Inside that window the customer is told to contact the provider. Providers and admins can always cancel, and unanswered
requests (pending) can always be withdrawn. The rules are in `src/lib/bookingStatus.ts`.

## Admin dashboard

`/admin` shows every provider's bookings: stats, a month calendar, the selected day's bookings (cancel, confirm, mark outcomes)
and a **New booking** form for phone or walk-in customers. Admin is never self-serve:

```bash
npm run make-admin -- you@example.com   # then sign out and back in
```

## Time zones

Instants are stored in UTC. Everyone sees times in their own browser's timezone, with the provider's time alongside when it differs.
The booking calendar groups slots by the **viewer's** days (`GET /api/services/:id/availability?month=...&tz=...`).
Provider working hours stay in the provider's timezone.

## Validation

The Zod schemas in `src/schemas/` run on the server (every API route) and in the browser (`src/lib/validate.ts`), so forms show the
same messages instantly. The server never trusts the browser.

## How double-booking

## How double-booking is prevented

1. **Server-side slot check.** The server recomputes the genuinely open slots (working hours, breaks, days off, lead time,
   existing bookings) and rejects any start time that isn't one of them, so forged requests fail.
2. **Serializable transaction.** The check and the insert happen in one `SERIALIZABLE` transaction.
3. **Postgres exclusion constraint** `booking_no_overlap` on `(providerId, tsrange(startsAt, endsAt))` for
   `PENDING`/`CONFIRMED` bookings. This is the final guarantee, even against bugs or manual SQL.

Ranges are half-open `[start, end)`: 10:00–11:00 and 11:00–12:00 do not conflict.
A cancelled booking releases its time. Rescheduling ignores the booking being moved, so it can overlap its own old slot.

## Time and timezones

- Instants are stored in UTC. A provider's hours are wall-clock times in **their** timezone (`User.timezone`),
  converted per date, so daylight-saving changes are handled correctly.
- Every booking is displayed in the provider's timezone, labelled (e.g. "GMT+3"), so customer and provider see the same time.
- Prices are whole amounts in the service's currency (default KES); there are no minor units.

## API

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| POST | `/api/register` | public | create account (`role`: CUSTOMER or PROVIDER) |
| POST | `/api/auth/callback/credentials` | public | sign in (Auth.js) |
| GET | `/api/services/:id/availability?month=YYYY-MM` | public | open start times, grouped by local date |
| GET / POST | `/api/bookings` | signed in | my bookings / create `{serviceId, startsAt, notes?}` → 409 if taken |
| GET / PATCH / DELETE | `/api/bookings/:id` | owner (DELETE: owner or provider) | read / reschedule `{startsAt}` / cancel |
| GET / POST | `/api/services` | provider | own services / create |
| PATCH / DELETE | `/api/services/:id` | provider | edit or archive / delete (archives if it has bookings) |
| GET / PUT | `/api/provider/availability` | provider | weekly schedule + timezone |
| GET / POST / DELETE | `/api/provider/time-off[/:id]` | provider | days off |

Times in requests and responses are ISO-8601 UTC strings.

## Layout

```
prisma/schema.prisma          User, Service, Availability, TimeOff, Booking
prisma/migrations/            includes the no-overlap exclusion constraint
src/lib/slots.ts              pure slot generation (timezone-aware, unit-tested)
src/lib/bookingService.ts     create / reschedule / cancel + conflict handling
src/lib/providerService.ts    services, schedule, time off
src/lib/auth.ts               Auth.js config, auth(), requireUser(), requireProvider()
src/schemas/                  Zod validation
src/components/               UI kit (ui.tsx), BookingFlow, BookingList, editors
src/app/                      pages + API routes
```
