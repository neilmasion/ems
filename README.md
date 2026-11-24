# EMS — Event Registration & QR Check-in

A full-stack event registration and QR code check-in web application built for the **Event Registration with QR Check-in** intern activity.

- **Target Level Reached:** Level 3 (Core + Intermediate + Advanced)
- **Time Zone:** Cebu local time (`Asia/Manila`, UTC+8)
- **Tech Stack:** React 18 (Vite + Tailwind CSS + TanStack Query) · Node.js + Express · Prisma ORM · PostgreSQL

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, TanStack React Query, Lucide Icons, `html5-qrcode` |
| **Backend** | Node.js, Express, Zod, bcrypt, JSON Web Tokens (`jsonwebtoken`), `qrcode`, Nodemailer, `express-rate-limit` |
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
Copy the example env file into `server/.env` and fill in your PostgreSQL credentials and secrets (never commit `.env`):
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

# Optional: Sandbox Email (Ethereal / Mailtrap)
MAIL_HOST=smtp.ethereal.email
MAIL_PORT=587
MAIL_USER=your-ethereal-user@ethereal.email
MAIL_PASS=your-ethereal-password
```

### 4. Run Database Migrations & Seed Data
```bash
cd server
npx prisma migrate dev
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

| Role | Username | Password | Permissions |
|------|----------|----------|-------------|
| **Organizer** | `admin` | `CebuDev2026!` | Full access (create/edit/publish/close events, manage attendees, check-in, audit logs) |
| **Door Staff** | `doorstaff` | `DoorStaff2026!` | Check-in screen & attendee list only (cannot create or edit events) |

---

## Seeded Events

1. **Cebu Dev Meetup 2026** — Ayala Center Cebu, Function Room 2 (Capacity: `30`, Status: `published`)
2. **React Workshop: Building Modern UIs** — IT Park Cebu, Tower 1 Conference Room (Capacity: `3`, Status: `published`)
3. **AI & Machine Learning Bootcamp** — Cebu Business Park, Innovation Hub (Capacity: `50`, Status: `draft`)

---

## Data Model

| Table | Key Columns |
|-------|-------------|
| `events` | `id`, `title`, `description`, `venue`, `starts_at`, `ends_at`, `capacity`, `status` (`draft \| published \| closed \| cancelled`) |
| `registrations` | `id`, `event_id`, `full_name`, `email`, `mobile`, `ticket_code` (unique), `status` (`confirmed \| waitlisted \| cancelled`), `waitlist_position`, `registered_at`, `checked_in_at`, `checked_in_by`, `cancelled_at` |
| `staff_users` | `id`, `name`, `username`, `password_hash`, `role` (`organizer \| door_staff`) |
| `audit_logs` | `id`, `staff_user_id`, `action`, `target_id`, `details`, `created_at` |

---

## Completed Features

### Level 1 — Core
- Upcoming event list with Cebu time (`Asia/Manila`), venue, and live spots left
- Event details page with capacity indicator and disabled "Full" state
- Registration form with client & server Zod validation (required fields, valid email, 11-digit PH mobile `09XXXXXXXXX`, duplicate email prevention, server-side capacity check)
- Mobile-friendly QR ticket page & ticket lookup (`ticket_code` + `email`)
- Staff authentication with `bcrypt` password hashing + JWT protection on `/api/staff/*`
- Staff check-in screen with clear status results (Checked in, Already checked in, On waitlist, Invalid ticket)
- Staff attendee list with search and summary totals

### Level 2 — Intermediate
- Event management CRUD (Draft, Published, Closed, Cancelled) with validation (`ends_at > starts_at`, capacity cannot be lowered below confirmed count)
- Automatic waitlist when an event is full with sequential waitlist position tracking
- Registration cancellation (blocks cancelling already checked-in tickets) and waitlist promotion (auto-promotion on cancel + manual promote)
- Undo check-in with audit logging
- Staff dashboard with per-event metrics and Excel-compatible CSV export (UTF-8 BOM)

### Level 3 — Advanced
- **Camera QR scanning** via `html5-qrcode` with automatic submission and manual fallback
- **Race-condition safety**:
  - *Registration*: Runs inside `prisma.$transaction` counting confirmed registrations and enforcing `@@unique([eventId, email])` before inserting.
  - *Check-in*: Uses an atomic conditional update (`updateMany` where `id` and `checkedInAt: null`) inside `prisma.$transaction` so two concurrent scans cannot both check in the same ticket.
- **Secure ticket codes**: Generated with `crypto.randomBytes(6)` (non-sequential `XXX-XXXXXX` format) + rate limiting (`express-rate-limit`) on ticket lookup (`5 req/min`).
- **Email notifications**: Nodemailer integration for registration confirmation (with inline QR) and waitlist promotion.
- **RBAC & Audit Logs**: `organizer` vs `door_staff` enforcement via `authorizeRole(...)` middleware, plus `audit_logs` recording key staff actions.

---

## Known Limitations
- Email sending requires valid SMTP/sandbox credentials (e.g., Ethereal or Mailtrap) in `server/.env`; otherwise email delivery errors are logged without blocking registration.
- Browser camera scanning on mobile devices requires HTTPS (or `localhost` during local development).

---

## Acceptance Checklist

### Level 1
- [x] Register for Cebu Dev Meetup 2026 on a phone-sized screen and see a ticket with a QR code.
- [x] Scan the QR with any phone QR app: it shows the same ticket code.
- [x] Refresh the browser, then find the ticket again with ticket code + email.
- [x] A wrong ticket code or wrong email shows "Ticket not found" and no details.
- [x] Register the same email twice for one event: the second attempt is blocked.
- [x] Submit the form with a bad email and a 10-digit mobile number: both show errors.
- [x] Open a full event: it shows "Full" and the Register button is disabled.
- [x] Open a staff page while signed out: redirected to the sign-in page.
- [x] Check in a valid ticket: green "Checked in" with the name.
- [x] Check in the same ticket again: yellow "Already checked in" with the first time.
- [x] Enter a made-up code or code from a different event: shows "Invalid ticket".
- [x] Attendee list shows correct registered and checked-in totals.

### Level 2
- [x] Create a Draft event: attendees cannot see it. Publish it: it appears.
- [x] Save an event whose end time is before its start time: blocked.
- [x] Lower capacity below the number registered: blocked with a message.
- [x] Fill an event, then join the waitlist and see position.
- [x] Scan a waitlisted ticket: shows waitlist status (not confirmed).
- [x] Cancel one confirmed registration: spots left increases / promotes waitlist.
- [x] Promote the first waitlisted person: they check in successfully.
- [x] Cancel a checked-in registration: blocked.
- [x] Undo a check-in: ticket can be checked in again, and undo is recorded.
- [x] Dashboard counts match attendee list; CSV export opens in Excel.

### Level 3
- [x] Camera QR scan on check-in screen with manual fallback.
- [x] Concurrent last-spot registration handled inside DB transaction.
- [x] Concurrent check-in handled atomically (`checkedInAt IS NULL`).
- [x] Non-sequential crypto-random ticket codes + rate-limited lookup.
- [x] Registration and waitlist-promotion emails supported via Nodemailer.
- [x] Role-based access (`door_staff` cannot create/edit events; `organizer` can).
- [ ] Deployed online over HTTPS (ready for Railway/Render deployment).
