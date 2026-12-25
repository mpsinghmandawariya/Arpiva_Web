# ARPIVA — Smart Donation, Relief & Supply Marketplace Platform (MERN Stack)

**ARPIVA** is a full-stack donation management, NGO requirement-matching, supply Marketplace, emergency relief crowdfunding, pickup-delivery tracking, and platform administration application built on the **MERN Stack (MongoDB, Express, React 19, Node.js)**.

It connects **Donors**, **Verified NGOs**, **Pickers**, and **Administrators** through four dedicated role-based web portals backed by an end-to-end transparent lifecycle from listing to verified distribution.

---

## Key Portals & Implemented Features

### 1. Donor Portal (`DONOR`)
- **Explore:** Browse 9 donation categories (`Clothes`, `Food`, `Books`, `Stationery`, `Toys`, `Daily-use essentials`, `Household items`, `Educational materials`, `Animals & Birds`) and inspect verified NGOs with live item requirement progress bars.
- **Donate Items (Multi-Step Wizard):** Create multi-item donations with item quantities, units, conditions (`NEW`, `GOOD`, `USABLE`), validated photo uploads, saved/new pickup addresses, preferred pickup date/time slot, and idempotent submission.
- **Supply Marketplace:** Browse Marketplace relief products, select quantities, fund supplies directly for a verified NGO (`UPI_QR` when configured or simulated test checkout), with atomic server-side stock deduction and NGO delivery tracking.
- **Emergency Incident Relief:** Discover verified crisis campaigns (`FLOOD`, `TRAIN_ACCIDENT`, `FIRE`, `NATURAL_DISASTER`, `MEDICAL_TRAGEDY`, `ANIMAL_WELFARE`, `OTHER`), submit community crisis appeals (moderated by Admin), and contribute funds or track personal contributions.
- **Animals & Birds Care:** Dedicated tab for donating animal/bird care supplies, ordering shelter items (`Millet Grain`, `Clay Water Bowls`, `Stray Nutrition`, `Vet First-Aid`) directly to verified sanctuaries, or contributing directly to verified animal welfare funds.
- **Money Donation (UPI QR):** Generate real NGO-specific `upi://pay` QR intents (for NGOs with an Admin-configured UPI ID, minimum configurable INR 1) with an explicit notice that QR generation does not settle or verify payment automatically.
- **History, Tracking & Certificate:** Filter past donations (`ALL`, `PENDING`, `ACTIVE`, `COMPLETED`), cancel pending donations, view chronological timeline updates with pickup/delivery/distribution proof photos, and print/save an in-browser **Certificate of Donation** modal once receipt is confirmed.
- **Profile & Support:** Manage profile info, upload avatar, manage pickup addresses, review in-app notifications, and submit/track support complaints.

### 2. NGO Portal (`NGO`)
- **Dashboard & Profile Verification:** Manage organization details, upload organization logo and verification certificates (`REGISTRATION_CERTIFICATE`, `80G_CERTIFICATE`, `TRUST_DEED`, `PAN_CARD`), and track Admin verification status.
- **Incoming Donations & Direct Picker Dispatch:** Accept or reject donor requests (with reason), assign or reassign verified pickers directly from the NGO's fleet (`POST /api/v1/ngos/me/donations/:id/assign-picker`), inspect pickup/delivery proof photos, independently confirm delivery receipt, and record item distribution with proof photos and partial/completed reconciliation.
- **Requirements & Marketplace Wishlist:** Publish custom item requirement drives, add Marketplace products directly to NGO requirement drives, and confirm receipt when Donor-funded Marketplace supplies arrive.
- **Emergency Relief Panels & Picker Fleet:** Launch NGO emergency relief campaigns and register verified Pickers individually under the NGO's fleet (`POST /api/v1/ngos/me/pickers`).
- **Money QR Logs:** View Admin-configured UPI ID and recorded Donor QR generation intents.

### 3. Picker Portal (`PICKER`)
- **Profile & Verification:** Register picker details, upload identity verification documents (`DRIVING_LICENSE`, `AADHAAR_ID`, `PROFILE_SELFIE`), and toggle real-time availability.
- **Open Pool & Active Jobs:** Claim available NGO-accepted donations from the open pickup pool or handle directly assigned jobs from NGOs/Admin.
- **Enforced Pickup-to-Delivery Proof Workflow:**
  1. Accept assignment & mark arrived at donor pickup location
  2. Upload mandatory pickup proof photo & confirm collection (`PICKED_UP`)
  3. Start transit & mark arrived at NGO (`IN_TRANSIT`)
  4. Upload mandatory delivery proof photo & confirm handoff (`DELIVERED` — awaiting independent NGO receipt confirmation)
  5. Report failed pickups with reason when needed

### 4. Admin Portal (`ADMIN`)
- **Live Analytics Dashboard:** Real-time MongoDB metrics, status distributions, monthly charts, and recent activity timeline.
- **Governance & Verification Queues:** Review NGO and Picker registration documents, approve/reject/request info, suspend or reactivate accounts, and configure verified NGO UPI IDs.
- **Dispatch & Donation Oversight:** Monitor all physical donations, manually assign/reassign/cancel picker dispatches, manage active categories, moderate Marketplace product catalog and order statuses, verify community/NGO emergency relief panels, triage complaints (`OPEN` → `UNDER_REVIEW` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`), export filtered JSON/CSV reports, view audit logs, and adjust platform settings (`minMoneyDonationInr`, `maxMoneyDonationInr`, `maxUploadSizeMb`, `maintenanceMode`).

---

## Donation Lifecycle Statuses

`PENDING` → `ACCEPTED` → `PICKER_ASSIGNED` → `PICKED_UP` → `IN_TRANSIT` → `DELIVERED` → `RECEIPT_CONFIRMED` → `DISTRIBUTED` → `COMPLETED`

Branch statuses: `REJECTED`, `CANCELLED`, `FAILED_PICKUP` (and `DRAFT` at schema level).

---

## Technology Stack

- **Frontend (`frontend/`):** React 19, TypeScript, Vite 6, React Router DOM 7, Axios (with single-flight token refresh), `qrcode.react`, `lucide-react`
- **Backend (`backend/`):** Node.js, Express 4, Mongoose 8, Argon2id (`argon2`), JWT access + rotating family-tracked refresh tokens, Multer (5 MB limit + magic-byte signature validation), Helmet, CORS, Express Rate Limit, Zod
- **Database:** MongoDB (`mongodb://127.0.0.1:27017/arpiva`)
- **Testing:** Vitest + Supertest (`backend/test/api.test.js`)

---

## Security & Reliability Architecture

- **Authentication:** Short-lived JWT access tokens + rotating SHA-256-hashed refresh tokens with token family reuse revocation; Argon2id password hashing; `requireAuth` and role-based `requireRoles(...)` middleware; public self-registration blocks `ADMIN` role (`403`).
- **Concurrency & Data Integrity:**
  - Single-flight frontend refresh token lock prevents parallel `401` bursts from triggering false reuse revocations.
  - Atomic `findOneAndUpdate` stock decrement (`$gte` + `$inc`) with rollback safeguards Marketplace inventory against overselling.
  - Atomic `$inc` updates protect incident campaign totals (`raisedAmountInr`, `supportersCount`).
  - Regex-safe search queries via `escapeRegex` across NGO, product, incident, and admin user searches.
- **File Uploads:** Stored outside the public root under `backend/storage/`, validated by MIME type, file extension, size limit (5 MB), and binary magic bytes (`JPEG`, `PNG`, `WEBP`, `PDF`).

---

## Repository Structure

```text
ARPIVA/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── storage/                  # Local file uploads (ignored in Git except .gitkeep)
│   ├── src/
│   │   ├── app.js                # Express setup, Helmet, CORS, JSON parser, API mounts
│   │   ├── server.js             # HTTP server bootstrap (default port 3000)
│   │   ├── seed.js               # Database seeder (categories, products, NGOs, campaigns, settings)
│   │   ├── config/
│   │   │   ├── db.js             # MongoDB connection
│   │   │   └── env.js            # Environment validation
│   │   ├── middleware/
│   │   │   ├── auth.js           # requireAuth & requireRoles RBAC guards
│   │   │   └── errorHandler.js   # Centralized Express error formatting
│   │   ├── models/
│   │   │   ├── Donation.js       # Physical donations, items, assignments, proof & distribution
│   │   │   ├── Incident.js       # IncidentCampaign & IncidentContribution
│   │   │   ├── Marketplace.js    # Product catalog & MarketplaceOrder
│   │   │   ├── Misc.js           # Category, Complaint, Notification, AuditLog, SystemSetting, tokens, UploadFile
│   │   │   ├── MoneyDonation.js  # UPI QR money intent records
│   │   │   ├── Ngo.js            # NGO profiles, documents, requirements
│   │   │   ├── Picker.js         # Picker profiles & ID documents
│   │   │   └── User.js           # Users & saved pickup addresses
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── public.routes.js
│   │   │   ├── users.routes.js
│   │   │   ├── donations.routes.js
│   │   │   ├── marketplace.routes.js
│   │   │   ├── incidents.routes.js
│   │   │   ├── ngos.routes.js
│   │   │   ├── pickers.routes.js
│   │   │   └── admin.routes.js
│   │   └── utils/
│   │       ├── regex.js
│   │       ├── serializeDonation.js
│   │       └── storage.js
│   └── test/
│       └── api.test.js           # End-to-end & regression API test suite (Vitest + Supertest)
└── frontend/
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts            # Dev server on :5173 proxying /api -> http://localhost:3000
    └── src/
        ├── App.tsx               # Role-based routing
        ├── main.tsx
        ├── api.ts                # Axios client + single-flight JWT refresh interceptor
        ├── AuthContext.tsx
        ├── AuthPages.tsx         # Login, Register, Forgot/Reset Password
        ├── components.tsx        # ArpivaMark, AuthImage, JourneyBar, Notifications, ImpactCertificateModal
        ├── index.css
        ├── DonorPortal.tsx
        ├── NgoPortal.tsx
        ├── PickerPortal.tsx
        └── AdminPortal.tsx
```

---

## Prerequisites

- **Node.js** (v20+ LTS recommended, with `npm`)
- **MongoDB** (running locally on `mongodb://127.0.0.1:27017` or a valid MongoDB Atlas URI)
- **Git**

---

## How to Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd ARPIVA
```

### 2. Configure & Run Backend (`backend/`)

```bash
cd backend
npm install
```

Create `backend/.env` from `backend/.env.example`:

- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **macOS / Linux (Bash):**
  ```bash
  cp .env.example .env
  ```

Update `JWT_ACCESS_SECRET` in `backend/.env` (at least 32 characters in production) and confirm `MONGO_URI`.

Seed the initial database (creates 9 categories, 17 Marketplace products, 3 verified demo NGOs, 4 relief campaigns, default settings, and your Admin account):

- **Windows (PowerShell):**
  ```powershell
  $env:SEED_ADMIN_EMAIL="admin@example.com"; $env:SEED_ADMIN_PASSWORD="StrongPassword123"; npm run seed
  ```
- **macOS / Linux (Bash):**
  ```bash
  SEED_ADMIN_EMAIL="admin@example.com" SEED_ADMIN_PASSWORD="StrongPassword123" npm run seed
  ```

Start the backend API (`http://localhost:3000/api/v1/health`):

```bash
npm run dev
```

### 3. Configure & Run Frontend (`frontend/`)

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173/` in your browser. Vite automatically proxies `/api` requests to `http://localhost:3000`.

### 4. Seeded Demo Accounts (Development Seeding)

After running `npm run seed`, the following local accounts exist in your database for testing:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | Value set in `SEED_ADMIN_EMAIL` | Value set in `SEED_ADMIN_PASSWORD` |
| **NGO (Books & Stationery)** | `seva.vidya@arpiva.local` | `NgoSeedPassword123` (dev seed only) |
| **NGO (Food & Care)** | `asha.trust@arpiva.local` | `NgoSeedPassword123` (dev seed only) |
| **NGO (Animals & Birds)** | `karuna.jeev@arpiva.local` | `NgoSeedPassword123` (dev seed only) |
| **Donor / Picker** | Register directly via `/register` | Chosen during sign-up |

> Change or remove demo NGO accounts before deploying to a live public production environment.

---

## API Modules Overview (`/api/v1`)

| Module | Base Prefix | Highlights |
| :--- | :--- | :--- |
| **Auth** | `/api/v1/auth` | `POST /register`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password`, `GET /me` |
| **Public** | `/api/v1` | `GET /health`, `/categories`, `/settings/public`, `/ngos`, `/ngos/:id`, `/ngos/:id/requirements`, `/ngos/:id/logo` |
| **Users & Inbox** | `/api/v1` | `GET/PATCH /users/me`, `POST /users/me/avatar`, `/addresses` CRUD, `/notifications` read tracking |
| **Donations & Money QR** | `/api/v1` | `POST/GET/PATCH/DELETE /donations`, `GET /donations/:id/tracking`, `POST/GET /donations/money-qr`, `POST/GET /uploads`, `/complaints` |
| **Marketplace** | `/api/v1` | `GET /products`, `POST /marketplace/orders`, `GET /marketplace/orders/my`, NGO wishlist & delivery confirmation, Admin catalog & order updates |
| **Emergency Incidents** | `/api/v1` | `GET /incidents`, `POST /incidents/report`, `POST /incidents/:id/donate`, NGO campaigns & Admin verification |
| **NGO Portal** | `/api/v1/ngos` | `POST /register`, `/me` profile/logo/docs, `/requirements`, `/me/donations` accept/reject/assign-picker/confirm-receipt/distribute, `/me/pickers`, `/me/money-donations` |
| **Picker Portal** | `/api/v1/pickers` | `POST /register`, `/me` profile/availability/ID docs, `/available-donations`, claim & stage transitions (`confirm`, `arrive-pickup`, `pickup-proof`, `confirm-pickup`, `start-transit`, `arrive-delivery`, `delivery-proof`, `confirm-delivery`, `fail`) |
| **Admin Panel** | `/api/v1/admin` | `/dashboard`, `/users`, `/ngos` verify/UPI/status, `/pickers` verify/status, `/donations`, `/assignments` dispatch/reassign/cancel, `/categories`, `/complaints`, `/reports` (JSON/CSV), `/audit-logs`, `/settings` |

---

## Testing & Production Build

### Backend API Suite (Vitest + Supertest)

Requires MongoDB running and configured in `backend/.env`:

```bash
cd backend
npm test
```

### Frontend Typecheck & Production Bundle

```bash
cd frontend
npx tsc --noEmit
npm run build
```

---

## CI/CD Pipeline & Containerized Deployment

ARPIVA includes automated **GitHub Actions CI/CD** workflows and multi-stage **Docker / Docker Compose** configurations.

### 1. Continuous Integration ([ci.yml](.github/workflows/ci.yml))

Triggered automatically on every push or pull request targeting `master` or `main` (and via manual `workflow_dispatch`):

1. **`backend-test`** — Spins up a clean `mongo:7` service container, installs backend dependencies (`npm ci`), and runs the 13-case Vitest + Supertest integration suite (`npm test`).
2. **`frontend-build`** — Installs frontend dependencies (`npm ci`), runs strict TypeScript typechecking (`npx tsc --noEmit`), builds the Vite bundle (`npm run build`), and uploads `frontend/dist` as a workflow artifact.
3. **`docker-verify`** — Validates `docker-compose.yml` (`docker compose config -q`) and verifies both `backend/Dockerfile` and `frontend/Dockerfile` build cleanly with Buildx cache (without pushing).

### 2. Continuous Deployment ([cd.yml](.github/workflows/cd.yml))

Triggered automatically on pushes to `master` / `main`, semantic tags (`v*.*.*`), or manually via `workflow_dispatch`:

1. **`verify`** — Re-runs backend API integration tests and the frontend TypeScript + Vite build prior to release.
2. **`publish-containers`** — Authenticates with **GitHub Container Registry (`ghcr.io`)** using the built-in `GITHUB_TOKEN` (`packages: write`) and builds/pushes:
   - `ghcr.io/<github-owner>/arpiva-backend` (`latest`, branch ref, `sha-...`, and semver tags)
   - `ghcr.io/<github-owner>/arpiva-frontend` (Nginx SPA + `/api/` reverse proxy with SSE support)
3. **`deploy`** — Conditionally triggers any configured hosting target (unconfigured targets are skipped cleanly so GHCR publishing never fails):

| Target | Required GitHub Repository Secrets / Variables |
| :--- | :--- |
| **Render** | `RENDER_BACKEND_DEPLOY_HOOK`, `RENDER_FRONTEND_DEPLOY_HOOK` |
| **Vercel (Frontend)** | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, and optional variable `VITE_API_BASE_URL` |
| **SSH + Docker Compose** | `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, optional `DEPLOY_PORT`, optional `DEPLOY_PATH` |

### 3. Running with Docker Compose Locally

Ensure Docker Desktop is running, set a strong 32+ character `JWT_ACCESS_SECRET` in your shell (or root `.env`), and start the full stack (`mongo` + `backend` + `frontend`):

```powershell
$env:JWT_ACCESS_SECRET="replace_with_a_strong_random_secret_at_least_32_characters"
docker compose up --build -d
```

- Frontend (Nginx + SPA + `/api` proxy + `/healthz` probe): `http://localhost:8080`
- Backend Health Checks: `GET /api/v1/health`, `GET /api/v1/health/live`, `GET /api/v1/health/ready`

### 4. Performance, CDN, Database & Security Architecture

- **CDN & Edge Caching:** Set optional `VITE_CDN_BASE_URL` (e.g., `https://cdn.example.com`) at frontend build time to rewrite Vite asset URLs and inject `<link rel="preconnect">` hints (`frontend/vite.config.ts`, `frontend/src/cdn.ts`). Nginx (`frontend/nginx.conf`) enables gzip compression and long-lived immutable `Cache-Control` / `CDN-Cache-Control` headers for `/assets/`, and `GET /api/v1/ngos/:id/logo` emits public edge cache headers.
- **Code Splitting:** `App.tsx` lazily loads each route and role portal (`DonorPortal`, `NgoPortal`, `PickerPortal`, `AdminPortal`, `AuthPages`) via `React.lazy` + `<Suspense>`, while `vite.config.ts` splits vendor chunks (`react-vendor`, `router-vendor`, `qr-vendor`, `http-vendor`).
- **MongoDB Indexes & Connection Pooling:** Compound indexes across all Mongoose models cover donor/NGO/picker/admin filters, geospatial coordinates, assignments, notifications, marketplace orders, and audit logs. Connection pooling (`MONGO_MAX_POOL_SIZE=25`, `MONGO_MIN_POOL_SIZE=2`, idle/socket timeouts) is configured in `backend/src/config/db.js`.
- **SQL & NoSQL Injection Protection:** `backend/src/middleware/security.js` blocks MongoDB operator keys (`$ne`, `$gt`, `$where`, etc.), dot-path traversal keys, prototype-pollution keys, null bytes, and SQL injection patterns across `req.params`, `req.query`, and `req.body`, paired with `strictQuery`, `escapeRegex`, and Zod input validation.
- **Clear Form Validation UX & Health Probes:** Backend `ZodError`/`ValidationError` handlers return structured `fieldErrors`, surfaced in the UI via accessible `<FormErrorBanner>` alerts and inline `.field-error-text` highlights. Live health probes expose `/api/v1/health`, `/api/v1/health/live`, `/api/v1/health/ready`, and Nginx `/healthz`.

To stop the containers while preserving MongoDB and uploaded files volumes:

```powershell
docker compose down
```

---

## Current MVP Scope & Missing / Future-Phase Items

The core workflows (Donor, NGO, Picker, Admin, Marketplace, Emergency Relief, Animals & Birds, File Uploads, and RBAC Security) are functional, while the following capabilities are intentionally outside the current MVP and planned for production hardening:

1. **Live Payment Gateway Settlement:** UPI QR (`money-qr`, optional on Marketplace & Relief) and Marketplace/Relief test checkouts are intended for MVP transparency/testing only; live Razorpay/Stripe payment gateway webhooks and automatic bank settlement verification are not integrated yet.
2. **Email / SMS OTP Provider:** `POST /api/v1/auth/forgot-password` generates hashed single-use reset tokens, and sets `externalDeliveryConfigured: false` (supporting a local dev preview flag `ALLOW_DEV_RESET_TOKEN_PREVIEW=true` instead of SMTP/Twilio email or SMS delivery).
3. **Server-Side PDF Certificates & Public Verification Route:** Donors can print/save a browser-rendered **Certificate of Donation** modal (`window.print()`), whereas server-generated PDF downloads, 80G tax receipt numbering, and a public `/verify/:certId` lookup endpoint are not yet built.
4. **Live GPS Routing & Push Notifications:** Tracking displays server-persisted timestamped status milestones (`statusEvents`) and relief campaigns support live Server-Sent Events (`/api/v1/incidents/stream`); turn-by-turn GPS navigation and WebPush/FCM notifications are not included yet.
5. **Cloud Object Storage:** Files currently save to local disk under `backend/storage/` (persisted via Docker volume `arpiva_storage` in Compose); cloud object storage (S3/GCS/Cloudinary) is recommended before scaling multi-replica containers.
6. **Frontend Automated Component/E2E Tests:** Backend Vitest API tests, frontend TypeScript/Vite builds, Docker image verification, and GitHub Actions CI/CD pipelines are active; Playwright/Vitest frontend UI tests are planned next.

---

## GitHub Upload Checklist

Before running `git push`:

1. Ensure `backend/.env` and any real credentials/secrets are **not** tracked (`git status` should never list `.env`).
2. Confirm build artifacts (`frontend/dist/`, `*.tsbuildinfo`), `node_modules/`, and uploaded files (`backend/storage/*` other than `.gitkeep`) remain ignored by `.gitignore`.
3. Stage and commit the complete MERN codebase cleanly before pushing to your GitHub remote.
