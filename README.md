# ARPIVA

**ARPIVA** is a full-stack donation management, NGO requirement-matching, pickup-delivery tracking, and platform administration application built with **Flutter (Mobile & Web)** and a **NestJS + TypeScript + Prisma + PostgreSQL** modular monolith backend.

---

## Overview & User Roles

ARPIVA connects **Donors**, **NGOs**, **Pickers**, and **Administrators** in a transparent end-to-end donation workflow:

1. **Donor**
   - Register/login with JWT + rotating refresh token session management.
   - Explore donation categories and discover **Admin-verified NGOs** and their active requirements.
   - Submit multi-item physical donations with uploaded photos, pickup addresses, and preferred pickup slots.
   - Support verified NGOs via **UPI QR Money Donation** (uses Admin-configured NGO UPI ID with transparent manual verification notice; minimum **INR 1**, configurable in Admin Settings).
   - View donation history, chronological tracking timeline, notifications, profile settings, and submit support complaints.

2. **NGO Portal**
   - Persistent sidebar workspace (`Dashboard`, `Profile`, `Donation Requests`, `Pickups`, `Money QR Logs`, `Settings`).
   - Register organization profile, upload verification documents, publish item requirements, accept/reject incoming donations, and independently confirm receipt after picker delivery.

3. **Picker Hub**
   - Persistent sidebar workspace (`Dashboard`, `Profile`, `Assigned Pickups`, `Active Deliveries`, `Pickup & Delivery Proof`, `History`, `Settings`).
   - Upload identity verification documents, toggle availability, and execute enforced collection-to-delivery transitions with mandatory pickup and delivery photo proof.

4. **Admin Panel**
   - Responsive dashboard displaying real PostgreSQL metrics and charts.
   - Manage users (search, role filter, activation/suspension with audit reason), NGO & Picker verification queues, NGO UPI IDs, manual Picker assignment/dispatch, physical donations, categories, support complaints (`OPEN` → `UNDER_REVIEW` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`), filtered JSON/CSV reports, append-only audit logs, and system settings.

---

## Technology Stack

- **Frontend:** Flutter, Dart (`>=3.3.0`), Riverpod, GoRouter, Dio, Material 3, `flutter_secure_storage`, `image_picker`, `qr`, `pdf`, `printing`
- **Backend:** Node.js, TypeScript, NestJS, Prisma ORM, Argon2id password hashing, Passport JWT, `@nestjs/throttler`, `class-validator`
- **Database:** PostgreSQL
- **File Storage:** Local filesystem (`backend/storage/`) for development

---

## Repository Structure

```text
ARPIVA/
├── .gitignore               # Ignores .env, node_modules, dist, storage uploads, Flutter build artifacts
├── README.md
├── backend/                 # NestJS + TypeScript + Prisma + PostgreSQL API
│   ├── prisma/              # Prisma schema, SQL migrations, and seed.ts
│   ├── src/
│   │   ├── addresses/       # Donor pickup addresses
│   │   ├── admin/           # Admin dashboard, verification, dispatch, reports, audit logs, settings
│   │   ├── auth/            # Registration, login, refresh rotation, logout, password reset
│   │   ├── categories/      # Donation categories
│   │   ├── common/          # Shared decorators, guards, enums, filters, utils
│   │   ├── complaints/      # Support complaints workflow
│   │   ├── config/          # Environment configuration
│   │   ├── database/        # PrismaService & DatabaseModule
│   │   ├── donation-items/  # Donation item records
│   │   ├── donations/       # Physical donations & UPI QR money intent logging
│   │   ├── health/          # Health & DB connectivity endpoint
│   │   ├── ngo-requirements/# NGO item requirement drives
│   │   ├── ngos/            # NGO registration, documents, acceptance, receipt confirmation
│   │   ├── notifications/   # Persisted in-app notifications
│   │   ├── pickers/         # Picker registration, ID documents, availability
│   │   ├── pickups/         # Picker assignment & pickup/delivery proof workflow
│   │   ├── tracking/        # Chronological donation tracking timeline
│   │   ├── uploads/         # Private multipart image/document uploads
│   │   └── users/           # Authenticated user profile endpoints
│   ├── storage/             # Local upload storage (kept outside public root)
│   ├── test/                # Jest E2E test suites
│   ├── .env.example         # Environment variable template
│   └── package.json
└── mobile/                  # Flutter application (Android & Web)
    ├── assets/              # Images, icons, illustrations
    ├── lib/
    │   ├── app/             # App initialization & root widget
    │   ├── core/            # Theme, GoRouter config, Dio client, secure storage, shared widgets
    │   ├── features/        # admin, authentication, donation, explore, history, ngo, ngo_discovery, picker, profile
    │   └── shared/          # Cross-feature models & enums
    ├── test/                # Flutter widget & unit tests
    ├── web/                 # Flutter Web entrypoint
    └── pubspec.yaml
```

---

## Prerequisites

Install the following on your system before running ARPIVA:

1. **Git**
2. **Node.js** (LTS `v20+` / `v24.x` recommended, with `npm`)
3. **PostgreSQL** (`15+` / `17+` running locally)
4. **Flutter SDK** (`>=3.3.0`, verified with `flutter doctor`)
5. **Browser** (Chrome or Edge for Flutter Web) **and/or Android Studio + Android SDK** (for Android emulator or physical device)

---

## How to Run Locally

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPO_URL>
cd ARPIVA
```

---

### 2. Backend Setup (`backend/`)

```bash
cd backend
npm install
```

#### Configure Environment Variables
Create `backend/.env` from `.env.example`:

- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **macOS / Linux (Bash):**
  ```bash
  cp .env.example .env
  ```

Edit `backend/.env` with your PostgreSQL credentials and a strong `JWT_ACCESS_SECRET` (at least 32 characters):

```env
NODE_ENV=development
PORT=3000
HOST=0.0.0.0
API_PREFIX=api/v1
CORS_ORIGIN=*

DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/arpiva?schema=public"

JWT_ACCESS_SECRET=CHANGE_ME_LOCAL_DEV_JWT_ACCESS_SECRET_MIN_32_CHARS
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_DAYS=7

PASSWORD_RESET_EXPIRES_MINUTES=15
ALLOW_DEV_RESET_TOKEN_PREVIEW=false

STORAGE_ROOT=./storage
```

#### Create Database, Run Migrations & Seed Data
1. Create the `arpiva` database in PostgreSQL (if it does not exist yet):
   ```sql
   CREATE DATABASE arpiva;
   ```
2. Generate the Prisma client, apply all migrations, and run the seed script:
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   npm run prisma:seed
   ```
   *(Optional)* To also seed an initial **Admin** account during seeding, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (minimum 8 characters) in your shell before running `npm run prisma:seed`:
   - **PowerShell:**
     ```powershell
     $env:SEED_ADMIN_EMAIL="admin@arpiva.local"; $env:SEED_ADMIN_PASSWORD="StrongAdminPassword123"; npm run prisma:seed
     ```
   - **Bash:**
     ```bash
     SEED_ADMIN_EMAIL="admin@arpiva.local" SEED_ADMIN_PASSWORD="StrongAdminPassword123" npm run prisma:seed
     ```

   The seed script creates 8 default donation categories and two verified demo NGOs (password `NgoSeedPassword123`):
   - `seva.vidya@arpiva.local` (Seva Vidya Foundation)
   - `asha.trust@arpiva.local` (Asha Annapurna Trust)

#### Start the Backend Server

```bash
# Development mode (watch)
npm run start:dev

# Or production build
npm run build
npm run start:prod
```

Verify the backend is running and connected to PostgreSQL:
- Open `http://localhost:3000/api/v1/health` (expected HTTP `200` with `"status": "ok"` and `"database": { "status": "up" }`).

---

### 3. Frontend Setup (`mobile/` — Web & Android)

Open a new terminal while keeping the backend running:

```bash
cd mobile
flutter pub get
```

#### Option A: Run on Web (Chrome / Edge)

```bash
flutter run -d chrome
```

To build a static web bundle (recommended with `--pwa-strategy=none` to prevent stale service-worker caching during local testing):

```bash
flutter build web --pwa-strategy=none
```

Then serve `mobile/build/web` on a local port (for example, using Python):

```bash
python -m http.server 8085 --directory build/web
```

Open `http://localhost:8085/` in your browser.

#### Option B: Run on Android Emulator or Physical Device

- If `mobile/android/` is not yet generated on your machine:
  ```bash
  flutter create --platforms=android .
  ```
- **Android Emulator** (automatically connects to `http://10.0.2.2:3000/api/v1`):
  ```bash
  flutter run
  ```
- **Physical Android Device** (pass your computer's LAN IP):
  ```bash
  flutter run --dart-define=API_BASE_URL=http://<YOUR_PC_LAN_IP>:3000/api/v1
  ```

---

## Running Tests & Code Checks

### Backend (`backend/`)
```bash
npm run lint       # TypeScript type-check (tsc --noEmit)
npm run build      # NestJS production build
npm test           # Unit tests
npm run test:e2e   # End-to-end tests
```

### Frontend (`mobile/`)
```bash
flutter analyze --no-fatal-infos
flutter test
```

---

## Core API Endpoints (`/api/v1`)

| Module | Key Endpoints |
| ------ | ------------- |
| **Health** | `GET /health` |
| **Auth & Users** | `POST /auth/{register,login,refresh,logout,forgot-password,reset-password}`, `GET /auth/me`, `GET /users/me`, `PATCH /users/me` |
| **Discovery & Donor** | `GET /categories`, `GET /ngos`, `GET /ngos/:id`, `GET /ngos/:id/requirements`, `GET /addresses`, `POST /addresses`, `POST /uploads`, `GET /uploads/:id` |
| **Donations & Tracking** | `POST /donations`, `GET /donations`, `GET /donations/:id`, `PATCH /donations/:id`, `DELETE /donations/:id`, `GET /donations/:id/tracking`, `POST /donations/money-qr` |
| **NGO Portal** | `POST /ngos/register`, `GET /ngos/me`, `PATCH /ngos/me`, `POST /ngos/me/documents`, `GET /ngo-requirements`, `POST /ngo-requirements`, `PATCH /ngo-requirements/:id`, `GET /ngos/me/donations`, `POST /ngos/me/donations/:id/{accept,reject,confirm-receipt}` |
| **Picker Hub** | `POST /pickers/register`, `GET /pickers/me`, `PATCH /pickers/me`, `PATCH /pickers/me/availability`, `POST /pickers/me/documents`, `GET /pickers/me/assignments`, `POST /pickers/assignments/:id/{confirm,arrive-pickup,pickup-proof,confirm-pickup,start-transit,arrive-delivery,delivery-proof,confirm-delivery,fail}` |
| **Complaints & Notifications** | `POST /complaints`, `GET /complaints/my`, `GET /notifications`, `PATCH /notifications/:id/read` |
| **Admin** | `GET /admin/dashboard`, `GET /admin/users`, `PATCH /admin/users/:id/status`, `GET /admin/ngos`, `POST /admin/ngos/:id/{verify,approve,reject,request-info}`, `PATCH /admin/ngos/:id/{status,upi}`, `GET /admin/pickers`, `POST /admin/pickers/:id/{verify,approve,reject}`, `PATCH /admin/pickers/:id/status`, `GET /admin/donations`, `GET /admin/assignments`, `POST /admin/donations/:id/assign-picker`, `POST /admin/assignments/:id/{reassign,cancel}`, `GET /admin/categories`, `POST /admin/categories`, `PATCH /admin/categories/:id`, `DELETE /admin/categories/:id`, `GET /admin/complaints`, `PATCH /admin/complaints/:id`, `GET /admin/reports`, `GET /admin/audit-logs`, `GET /admin/settings`, `PATCH /admin/settings`, `GET /admin/money-qr` |

---

## Before Pushing to GitHub

1. Ensure `backend/.env` is **never** committed (it is excluded in `.gitignore`).
2. Check `backend/.env.example` and replace any real local credentials with placeholder values (e.g., `YOUR_PASSWORD`) before staging and committing.
3. Verify `git status` does not include `backend/node_modules/`, `backend/dist/`, `backend/storage/` uploads, or `mobile/build/`.

```bash
git status
git add .
git commit -m "Add ARPIVA full-stack application and setup documentation"
git push -u origin main
```
