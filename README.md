# Convene — Event Registration & QR Check-in (EMS)

A full-stack event registration and QR code check-in web application built for the **Event Registration with QR Check-in** intern activity.

- **Target Level Reached:** Level 3 (Core + Intermediate + Advanced)
- **Time Zone:** Cebu local time (`Asia/Manila`, UTC+8)
- **Tech Stack:** React 18 (Vite + Tailwind CSS + TanStack Query) · Node.js + Express · Prisma ORM · PostgreSQL
- **Deployed App:** Hosted over HTTPS (Vercel frontend + Render API & PostgreSQL — see `client/vercel.json` and `render.yaml`)

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, TanStack React Query, Lucide Icons, `html5-qrcode` |
| **Backend** | Node.js, Express, Zod, `bcrypt`, JSON Web Tokens (`jsonwebtoken`), `qrcode`, Nodemailer / Resend API, `express-rate-limit` |
| **Database** | PostgreSQL with Prisma ORM (`@prisma/client`) |

---

## Setup & Run Instructions

### 1. Prerequisites
- Node.js (v18+ recommended)
- PostgreSQL running locally (or a cloud PostgreSQL instance)

### 2. Clone & Install Dependencies
```bash
git clone https://github.com/neilmasion/ems.git
cd ems

# Install root, server, and client dependencies
npm install
cd server && npm install
cd ../client && npm install
cd ..
```

### 3. Configure Environment Variables
Copy the example env file into `server/.env` and fill in your PostgreSQL credentials, seed passwords, and secrets (never commit `.env`):
```bash
cp server/.env.example server/.env
```

Edit `server/.env`:
```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/ems_dev
JWT_SECRET=your-strong-random-secret
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

ADMIN_PASSWORD=your-demo-admin-password
DOOR_STAFF_PASSWORD=DoorStaff2026!

# Optional: Sandbox Email (Ethereal / Mailtrap / Resend)
MAIL_HOST=smtp.ethereal.email
MAIL_PORT=587
MAIL_USER=your-ethereal-user@ethereal.email
MAIL_PASS=your-ethereal-password
```

### 4. Run Database Migrations & Seed Data
```bash
cd server
npx prisma migrate deploy
npx prisma generate
node prisma/seed.js
cd ..
```

### 5. Run the App
From the root directory (`EMS/`):
```bash
npm run dev
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000`

---

## Demo Staff Logins

Staff passwords are configured in `server/.env` (`ADMIN_PASSWORD` and `DOOR_STAFF_PASSWORD`) before running `node prisma/seed.js`.

| Role | Username | Password Source | Permissions |
|------|----------|-----------------|-------------|
| **Organizer** | `admin` | `ADMIN_PASSWORD` in `server/.env` | Full access: create/edit/publish/close events, manage attendees, promote waitlist, check-in, audit logs, staff team |
| **Door Staff** | `doorstaff` | `DOOR_STAFF_PASSWORD` in `server/.env` | Check-in screen only (cannot create, edit, or publish events or view admin pages) |

---

## Seeded Events

1. **Cebu Dev Meetup 2026** — Ayala Center Cebu, Function Room 2 (Capacity: `30`, Status: `published`)
2. **React Workshop: Building Modern UIs** — IT Park Cebu, Tower 1 Conference Room (Capacity: `3`, Status: `published`, seeded with 3 confirmed registrations so testers immediately see `Full` and the waitlist)
3. **AI & Machine Learning Bootcamp** — Cebu Business Park, Innovation Hub (Capacity: `50`, Status: `draft`)
4. **Cebu Cloud & DevOps Summit 2026** — Radisson Blu Cebu, Grand Ballroom (Capacity: `80`, Status: `published`, past event shown as `Ended`)

---

## Data Model

| Table | Key Columns |
|-------|-------------|
| `events` | `id`, `title`, `description`, `image_url`, `venue`, `starts_at`, `ends_at`, `capacity`, `status` (`draft \| published \| closed \| cancelled`) |
| `registrations` | `id`, `event_id`, `full_name`, `email`, `mobile`, `ticket_code` (unique), `status` (`confirmed \| waitlisted \| cancelled`), `waitlist_position`, `registered_at`, `checked_in_at`, `checked_in_by`, `cancelled_at` |
| `staff_users` | `id`, `name`, `username`, `email`, `password_hash`, `role` (`organizer \| door_staff`), `reset_token`, `reset_token_expires_at` |
| `staff_invites` | `id`, `email`, `role`, `token` (unique), `invited_by`, `expires_at`, `accepted_at` |
| `audit_logs` | `id`, `staff_user_id`, `action`, `target_id`, `details`, `created_at` |

---

## Completed Features

### Level 1 — Core
- Public event list (`Grid` and `List` views) with title, date, Cebu time start & end (`Asia/Manila`), venue, live spots left, and `Ended` marker for past events
- Event details page with capacity progress and registration flow
- Registration form with client + server Zod validation (required fields, email, 11-digit PH mobile `09XXXXXXXXX`, duplicate email prevention per event, server-side capacity checks)
- Mobile-friendly QR ticket page (uses server-generated PNG QR from `qrcode`) & ticket lookup (`ticket_code` + `email`)
- Staff sign-in (`bcrypt` password hashing + JWT + forgot/reset password) and server-side `/api/staff/*` auth guard
- Staff check-in screen with clear color + text results (`Checked in`, `Already checked in`, `On waitlist — not confirmed`, `Cancelled`, `Invalid ticket`)
- Staff attendee list with search and live summary totals (`registered / capacity`, `checked in / registered`)

### Level 2 — Intermediate
- Event management CRUD (`Draft`, `Published`, `Closed`, `Cancelled`) with `endsAt > startsAt`, `capacity >= 1`, and capacity-floor protection against confirmed registrations
- Waitlist support when an event is full (shows waitlist position `#N`, blocks door entry / hides active QR pass until promoted, and allows staff promotion via **Promote** button)
- Cancellation by attendee (from ticket page via `ticketCode + email`) and by staff (blocks cancelling checked-in tickets, frees 1 spot, re-indexes remaining waitlist)
- Undo check-in with `audit_logs` attribution (`staffUserId` + timestamp)
- Staff dashboard showing upcoming/all events with `capacity`, `confirmed`, `waitlisted`, `cancelled`, `checkedIn`, and `noShows` (shown once the event starts), live check-in counter, and Cebu-time UTF-8 BOM CSV export for Excel

### Level 3 — Advanced
- **Camera QR scanning**: `html5-qrcode` scanner with 2-second result display + scan cooldown lock before ready for the next scan, plus manual fallback
- **Race-condition safety**:
  - *Registration*: Runs inside `prisma.$transaction` with a PostgreSQL row lock (`SELECT id FROM events WHERE id = $1 FOR UPDATE`) and unique constraint `@@unique([eventId, email])` so two simultaneous last-spot requests serialize cleanly (one gets confirmed, the second is waitlisted).
  - *Check-in*: Uses `prisma.$transaction` with an atomic conditional update (`updateMany` where `id`, `status: 'confirmed'`, and `checkedInAt: null`) so concurrent scans on two phones can only succeed once (`count === 1`), while the losing scan returns `"Already Checked In"`.
- **Secure QR codes & rate limiting**: Non-sequential 9-char base36 `ticketCode` generated via `crypto.randomBytes(6)`, plus `express-rate-limit` on ticket lookup/cancel (`5 req/min`) and check-in (`40 req/min`) endpoints
- **Email notifications**: Confirmation email (with QR pass) on registration and confirmation email on waitlist promotion via Gmail webhook, Resend API, or Nodemailer SMTP/Ethereal fallback
- **Roles & audit logs**: Strict `organizer` vs `door_staff` enforcement on both backend (`authorizeRole('organizer')`) and frontend (`ProtectedRoute`, `Sidebar`, role-based login redirect), plus full `audit_logs` tracking
- **HTTPS Deployment**: Configured for Vercel (`client/vercel.json`) + Render (`render.yaml`) over HTTPS

---

## Known Limitations
- **Event-day check-in enforcement**: Currently `POST /api/staff/events/:id/checkin` does not block check-ins before the event's scheduled calendar day so seeded future events (e.g., Cebu Dev Meetup on Dec 15) can be tested immediately at any time.
- **Ticket lookup**: Uses `ticketCode + email` (mobile number lookup is not enabled separately).
- **Email delivery**: Requires valid SMTP, Resend, or Gmail webhook credentials in `server/.env` (falls back to Ethereal test accounts locally).
- **Mobile camera scanning**: Requires HTTPS (or `localhost` in local dev) for browser camera permissions.

---

## Acceptance Checklist

### Level 1
- [x] Register for Cebu Dev Meetup 2026 on a phone-sized screen and see a ticket with a QR code.
- [x] Scan the QR with any phone QR app: it shows the same ticket code.
- [x] Refresh the browser, then find the ticket again with ticket code + email.
- [x] A wrong ticket code or wrong email shows "Ticket not found" and no details.
- [x] Register the same email twice for one event: the second attempt is blocked.
- [x] Submit the form with a bad email and a 10-digit mobile number: both show errors.
- [x] Open the seeded full event: shows "Full" (`0 of 3 left`) on the event list/details.
- [x] Open a staff page while signed out: redirected to the sign-in page.
- [x] Check in a valid ticket: green "Checked in" with the attendee's name.
- [x] Check in the same ticket again: yellow "Already checked in" with the first time.
- [x] Enter a made-up code or code from a different event: shows "Invalid ticket".
- [x] Attendee list shows correct registered and checked-in totals.

### Level 2
- [x] Create a Draft event: attendees cannot see it. Publish it: it appears.
- [x] Save an event whose end time is before its start time: blocked.
- [x] Lower capacity below the number registered: blocked with a message.
- [x] Fill an event, then join the waitlist and see your position.
- [x] Scan a waitlisted ticket: shows "On waitlist — not confirmed" (red).
- [x] Cancel one confirmed registration (attendee or staff): spots left increases by 1; scanning it shows "Cancelled" (red).
- [x] Promote the first waitlisted person: they now check in successfully.
- [x] Try to cancel a checked-in registration: blocked.
- [x] Undo a check-in: ticket can be checked in again, and the undo is recorded.
- [x] Dashboard counts (`capacity`, `confirmed`, `waitlisted`, `cancelled`, `checked in`, `no-shows`) match attendee list; CSV export opens in Excel.

### Level 3
- [x] Camera QR scan on check-in screen shows result (~2s) then readies for next scan, with manual fallback.
- [x] Concurrent last-spot registration handled inside DB transaction (`FOR UPDATE`).
- [x] Concurrent check-in handled atomically (`status: 'confirmed'`, `checkedInAt: null`).
- [x] Non-sequential crypto-random ticket codes + rate-limited lookup (`5 req/min`) and check-in (`40 req/min`).
- [x] Registration and waitlist-promotion emails supported via Gmail webhook / Resend / Nodemailer.
- [x] Role-based access (`door_staff` is check-in only and cannot create/edit events; `organizer` manages events and staff).
- [x] Configured and deployed online over HTTPS (Vercel + Render).
