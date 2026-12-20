# LabCare — Project Overview & Health Check (`My_project.md`)

> Last checked: 2026-12-20  
> Workspace: `/Users/arushsingla/Downloads/labcare-full-mvp`  
> Name: **Delhi Diagnostic Centre & LabCare Enterprise LIS** (`delhi-diagnostic-centre-labcare` v1.0.0)

---

## 1. Project Architecture

This repository currently runs in a **hybrid (dual-mode)** setup:

1. **Root Next.js App (Vercel target)** — `app/` + `next.config.mjs` + `vercel.json`
   - Frontend catch-all route (`app/[[...slug]]/page.jsx`) renders `app/ClientShell.jsx`, which wraps the existing React Router SPA from `client/src/App.jsx`.
   - Backend catch-all API route (`app/api/[[...path]]/route.js`) tries to adapt Web `Request`/`Response` into the Express app exported from `server/src/app.js`.
2. **Legacy / Standalone Full-Stack App (`client/` + `server/`)**
   - `client/` — Standalone React 18 + Vite 6 SPA (proxies `/api` to `http://localhost:4000` in dev; served by Nginx in Docker).
   - `server/` — Standalone Express 4 API server on port `4000` (`server/src/index.js`), managed with PM2 (`server/ecosystem.config.cjs`) or Docker.

```text
labcare-full-mvp/
├── app/                     # Next.js 15 App Router wrapper (frontend + API bridge)
│   ├── layout.jsx
│   ├── ClientShell.jsx
│   ├── [[...slug]]/page.jsx
│   └── api/[[...path]]/route.js
├── client/                  # React 18 + Vite 6 SPA (UI, routes, styles, constants)
│   ├── src/App.jsx          # Main app (~7,532 lines)
│   ├── src/constants.js     # Lab info, tube guide, defaults, FAQs, SaaS plans
│   ├── Dockerfile & nginx.conf
│   └── vite.config.js
├── server/                  # Node.js + Express 4 backend API
│   ├── prisma/              # Schema, migrations, seed.js
│   ├── scripts/             # db-status, db-backup, db-restore, clean-fake-data, verify-backend
│   ├── src/
│   │   ├── app.js & index.js
│   │   ├── config/          # env.js, db.js, dbBootstrap.js
│   │   ├── middleware/      # auth.js, security.js, upload.js, errorHandler.js
│   │   ├── routes/          # 10 modular Express route files
│   │   ├── services/        # ai, audit, communication, dispatch, payment, pdf, specimen
│   │   └── utils/           # authCrypto, googleAuth, sanitize
│   ├── uploads/             # Local prescriptions & reports storage (gitignored)
│   ├── backups/             # JSON DB backups (gitignored)
│   └── Dockerfile & ecosystem.config.cjs
├── docker-compose.yml       # Postgres 16 + API server + Nginx client
├── next.config.mjs
├── vercel.json
└── package.json
```

---

## 2. Tech Stack

### Frontend
- **Next.js**: `^15.3.0` (installed: `15.5.31`) — App Router shell at repo root
- **React / React DOM**: `^18.3.1`
- **Routing**: `react-router-dom` `^6.28.1`
- **Icons**: `lucide-react` `^0.468.0`
- **Legacy Build Tool**: `vite` `^6.0.5` + `@vitejs/plugin-react` `^4.3.4` (`client/` built with `vite v6.4.5`)
- **Styling**: Custom CSS (`client/src/style.css`, `client/src/App.css`)

### Backend
- **Runtime**: Node.js (ES Modules, `"type": "module"`)
- **Framework**: `express` `^4.21.2`
- **ORM**: `prisma` + `@prisma/client` (`^6.19.3` aligned across root & `server/`)
- **Authentication & Security**:
  - `jsonwebtoken` `^9.0.2` (15-min access JWT + DB-backed 7-day rotating refresh sessions + `HttpOnly` cookies + `Authorization: Bearer` support)
  - `bcryptjs` `^2.4.3` (password hashing)
  - `helmet` `^8.3.0` (CSP & security headers)
  - `cors` `^2.8.5` (origin allowlist)
  - `express-rate-limit` `^8.7.4` (tiered limiters: general, auth, public booking, report verification, AI)
  - Custom CSRF origin check for cookie auth, token versioning, account lockout, MFA/TOTP helpers (`server/src/utils/authCrypto.js`), Google OAuth 2.0 ID token verification via JWKS (`server/src/utils/googleAuth.js`)
  - Built-in `node:zlib` gzip compression middleware
- **File Uploads**: `multer` `^2.5.0` (JPG/PNG/WebP/PDF, 15 MB max, magic-byte validation, safe path resolution; `/tmp/labcare-uploads` on Vercel, `server/uploads` locally)
- **PDF & QR Generation**: `pdfkit` `^0.16.0` (streaming PDF reports & GST tax invoices) + `qrcode` `^1.5.4`
- **Email**: `nodemailer` `^10.5.0` (SMTP; falls back to console simulation when SMTP env vars are unset)
- **Env Loading**: `dotenv` `^16.4.7`

### Infrastructure & Deployment
- **Vercel** (`vercel.json`: `"framework": "nextjs"`)
- **Docker / Docker Compose** (`postgres:16-alpine`, `node:22-alpine`, `nginx:alpine`)
- **PM2** (`server/ecosystem.config.cjs`, 1 instance, 500 MB max memory restart)

---

## 3. Database

- **Engine (Local Running)**: `PostgreSQL 18.4 (Postgres.app)` on `localhost:5432`
- **Database Name**: `labcare` (note: `docker-compose.yml` and `.env.example` default to `medical_lab`)
- **Docker Image**: `postgres:16-alpine`
- **ORM / Migrations**: Prisma (`server/prisma/schema.prisma`, 4 migrations in `server/prisma/migrations/`)
- **Active Indexes**: `45` PostgreSQL indexes
- **Referential Integrity**: `0` orphaned Appointment FKs, `0` orphaned Report FKs

### Prisma Models (13 total)

| Model | Purpose | Live Record Count (Checked) |
| :--- | :--- | ---: |
| `User` | Admin, Lab Technician & Patient login accounts, lockout, MFA, `tokenVersion` | 3 |
| `Patient` | Patient demographics, UHID (`PAT-XXXX`), contact info | 1 |
| `Test` | Diagnostic test catalog, pricing (paise), sample type, turnaround hours | 25 |
| `TestPackage` | Bundled preventive health packages | 7 |
| `Appointment` | Walk-in / home collection bookings, schedule, Razorpay/COD payment state | 4 |
| `AppointmentTest` | Junction table (`Appointment` ↔ `Test`) | 5 |
| `Report` | Lab reports, status lifecycle, QR token hash, PIN hash, assigned tech | 7 |
| `ReportTest` | Individual test results, unit, reference range, flag, tech note | 15 |
| `AIExplanation` | AI-generated patient-friendly report summaries | 1 |
| `Notification` | In-app notifications & dispatch logs | 11 |
| `AuditLog` | Compliance & action audit trail | 126 |
| `Session` | DB-backed rotating refresh token sessions | *(not reported by `db-status.js`)* |
| `VerificationToken` | Email verification / password reset OTP codes | *(not reported by `db-status.js`)* |

### Enums (3)
- `UserRole`: `ADMIN`, `LAB_TECHNICIAN`, `PATIENT`
- `ReportStatus`: `DRAFT`, `PROCESSING`, `SUBMITTED`, `VERIFIED`, `PUBLISHED`
- `AppointmentStatus`: `REQUESTED`, `CONFIRMED`, `COMPLETED`, `CANCELLED`

### Migrations
1. `20261107074340_init`
2. `20261107172903_add_appointment_tests`
3. `20261107183240_add_notifications`
4. `20261111150000_add_appointment_payment`

---

## 4. External Services & Integrations

Configured via environment variables (key names present in `server/.env`: `DATABASE_URL`, `PORT`, `CLIENT_ORIGIN`, `JWT_SECRET`, `AI_API_URL`, `GROQ_API_KEY`, `AI_MODEL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` — values intentionally omitted).

| Service | Implementation | Fallback Behavior |
| :--- | :--- | :--- |
| **AI Clinical Assistant** | Groq / OpenAI-compatible chat completions (`server/src/services/aiService.js`, default model `openai/gpt-oss-120b`) | Built-in rule-based clinical summary fallback |
| **Payments** | Razorpay Orders API + HMAC-SHA256 signature & webhook verification (`server/src/services/paymentService.js`) | Mock order mode in non-prod; returns `503` in prod if unset |
| **Google OAuth 2.0** | RS256 ID token verification via Google JWKS (`server/src/utils/googleAuth.js`) | Returns `503` if `GOOGLE_CLIENT_ID` is unset |
| **Email (SMTP)** | Nodemailer (`server/src/services/communicationService.js`) | Console simulation (logs masked email/phone, never logs OTP) |
| **SMS / WhatsApp** | Booking/status SMS logged; frontend opens WhatsApp chat link (`+91 93068 48671`) | Simulated log in server console |

---

## 5. Backend API Modules (`server/src/routes/`)

- `/api/auth` — `authRoutes.js` (config, login, register, refresh, logout, sessions, OTP/verify, password reset, MFA, Google login, profile)
- `/api/public` — `publicRoutes.js` (tests, packages, public booking, Razorpay order/verify/webhook, QR report verify/AI/PDF)
- `/api/patient` — `patientRoutes.js` (patient profile, appointments, reports, PDFs, invoices, bookings)
- `/api/dashboard` — `dashboardRoutes.js` (admin analytics & revenue trends)
- `/api` (patients) — `patientManagementRoutes.js` (staff patient CRUD & search)
- `/api/tests` — `testRoutes.js` (test catalog CRUD)
- `/api/packages` — `packageRoutes.js` (health package CRUD)
- `/api/appointments` — `appointmentRoutes.js` (list, create, assign, status, specimen barcodes, convert to report, GST invoice)
- `/api/reports` — `reportRoutes.js` (list, create, update results, submit/verify/publish, AI explanation, PDF)
- `/api/notifications` — `notificationRoutes.js` (list & mark read)
- `/api/files/:bucket/:filename` — Authenticated staff-only file serving (`prescriptions` / `reports`)
- `/api/health` (public) & `/api/health/deep` (admin-only)

---

## 6. Frontend Routes (`client/src/App.jsx`)

- **Public**: `/book`, `/report/:token`, `/pricing`, `/saas`, `/tests-packages`, `/timeline`, `/offers`, `/gallery`, `/about`, `/why-us`, `/map`, `/contact`, `/faq`, `/reviews`, `/hours`, `/payments`, `/login`, `/dashboard` (`/upload-prescription` redirects to `/book`)
- **Authenticated Portal**: `/`, `/dashboard`, `/patients`, `/tests`, `/appointments`, `/reports`

---

## 7. Run & Health Check Results

### Verified After Next.js Fixes (2026-12-20)
| Check | Result |
| :--- | :--- |
| `npm run build` (root Next.js build + Prisma generate) | **PASS** — Next.js `15.5.31`, zero lockfile warnings |
| `npm run db:status` (without manual `--env-file`) | **PASS** — PostgreSQL 18.4 connected, 45 indexes, 0 orphaned FKs |
| Next.js pages (`GET /`, `/login`, `/book`) | **PASS** — all `HTTP 200` (SSR crash fixed) |
| `API_URL=http://localhost:3001/api npm run test:backend` | **PASS (15/15)** — including gzip JSON, GST Invoice PDF (3KB), NABL Report PDF (6KB), QR + AI, and auto-cleanup |
| HttpOnly cookie auth (`POST /api/auth/login` → `GET /api/health/deep`) | **PASS** — `status: "healthy"`, `database: "connected"`, `aiAssistant: "live"`, `paymentGateway: "mock"`, `notifications: "simulation"` |
| `npm run build --prefix client` (legacy Vite build) | **PASS** — built in `803ms` |
| Git hygiene (`.gitignore`) | **PASS** — `server/.env`, `server/backups/`, and `server/uploads/` are not tracked |

### Fixes Applied to Run Fully on Next.js
1. **SSR crash fixed** (`app/ClientShell.jsx` + new `app/BrowserApp.jsx`): Moved `BrowserRouter` into a client-only dynamically imported module (`ssr: false`).
2. **Express-in-Next.js API adapter fixed** (`app/api/[[...path]]/route.js`):
   - Switched from a bare `new Writable(...)` mock to real `http.IncomingMessage` + `http.ServerResponse` (fixes `TypeError: Cannot read properties of undefined (reading 'push')` in `res.send()`/`res.json()`).
   - Stripped `accept-encoding` on the synthetic Express request so Next.js handles compression consistently (fixes corrupted gzip JSON responses).
3. **Environment loading fixed** (`server/src/config/env.js` & `server/src/config/db.js`): Loads root `.env` first, then `server/.env` (without overriding existing platform env vars), fixing Next.js API startup AND CLI scripts (`npm run db:status`, `db:backup`, `db:restore`, `verify-backend.js` cleanup).
4. **PDFKit font loading & workspace warning fixed** (`next.config.mjs`):
   - Added `outputFileTracingRoot: __dirname` (eliminates multiple-lockfiles warning).
   - Externalized `pdfkit` in server webpack config and added `./node_modules/pdfkit/js/data/**/*` to `outputFileTracingIncludes` (fixes `ENOENT: .../Helvetica.afm` for PDF generation).

### Remaining Minor Items (Non-Blocking)
1. **`verify-backend.js` log typo**: Prints `(Uptime: NaNs)` because `/api/health` no longer returns an `uptime` field.
2. **Legacy Vite env var mismatch**: `client/src/App.jsx` line 75 reads `process.env?.NEXT_PUBLIC_API_URL || "/api"` instead of `import.meta.env.VITE_API_URL` (default `/api` still works with Nginx proxy).
3. **`db-status.js` omits 2 models**: Does not display row counts for `Session` and `VerificationToken`.
4. **Metadata / Docs drift**:
   - `gstin`: `server/src/config/env.js` uses `06AAAAA0000A1Z5`, while `client/src/constants.js` uses `06AAACD1234F1Z5`.
   - `email`: `server/src/config/env.js` uses `contact@delhilab.in`, while `client/src/constants.js` uses `care@delhilab.in`.
   - `AI_MODEL`: `README.md` says `llama-3.3-70b-versatile`, while `env.js` and `.env.example` default to `openai/gpt-oss-120b`.
   - `README.md` mentions `/upload-prescription` as a dedicated page, but `client/src/App.jsx` redirects it to `/book`.
   - Database name: local `server/.env` uses `labcare`, while `docker-compose.yml` / `.env.example` default to `medical_lab`.
5. **CSS build warnings**: 2 harmless `autoprefixer: end value has mixed support` warnings in `client/src/App.css`.

---

## 8. Useful Commands

```bash
# Primary: Run full app through Next.js (frontend + /api/* on port 3000)
npm run build
npm run start
# or for dev:
npm run dev

# Verify Next.js API end-to-end (replace 3000 with your port)
API_URL=http://localhost:3000/api npm run test:backend

# Database status & Prisma Studio
npm run db:status
npm run db:studio

# Legacy standalone backend (port 4000) & frontend (port 5173)
npm run dev:server
npm run dev:client
```

---

## 9. Vercel / Production Deployment Checklist

- [ ] **Environment variables** — Set all required vars from root `.env.example` in Vercel Project Settings (`DATABASE_URL`, `JWT_SECRET` ≥ 16 chars, `CLIENT_ORIGIN`, `PUBLIC_APP_URL`).
- [ ] **Database migrations & seed** — Run against your production PostgreSQL before opening traffic:
  ```bash
  npx prisma migrate deploy --schema=server/prisma/schema.prisma
  DATABASE_URL="<prod-url>" npm run seed
  ```
- [ ] **Prisma tracing** — Root & `server/` Prisma versions are aligned at `^6.19.3`, and `next.config.mjs` traces `.prisma/client` binaries + `pdfkit` font files for `/api/**`. Run one clean Vercel preview deploy to verify `/api/health` and PDF downloads.
- [ ] **Persistent file uploads** — On Vercel, `server/src/middleware/upload.js` writes to `/tmp/labcare-uploads` (ephemeral across cold starts). Switch prescription/report storage to Vercel Blob, S3, or Cloudinary for production persistence.
- [ ] **Online payments (Razorpay)** — Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` (production returns `503` in mock mode). Configure the webhook URL as `https://<your-domain>/api/public/payment/webhook`.
- [ ] **Email & OAuth (Optional)** — Set `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`/`SMTP_FROM` for real OTP/report emails, `GOOGLE_CLIENT_ID` for Google Sign-In, and `GROQ_API_KEY` for live AI summaries.
- [ ] **Rate limiting** — `express-rate-limit` uses in-memory state (per serverless instance). For strict multi-instance rate limiting, back it with Redis / Upstash.
- [ ] **Post-deploy smoke test** — Verify `GET /`, `GET /login`, `GET /api/health`, `GET /api/public/tests`, login cookie flow (`GET /api/health/deep`), and a test PDF download.
