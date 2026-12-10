# MediCare

MediCare is a healthcare services platform with a Next.js web app and an Express API backed by MongoDB. It includes patient health tools, doctor and provider workspaces, pharmacy ordering, lab workflows, hospital bed management, and an admin dashboard.

## Project layout

```text
.
├── backend/       Express API, MongoDB models, integrations, and seed scripts
├── frontend/      Next.js App Router application
├── docs/          Architecture, feature, API, and runbook documentation
├── ENV_SETUP.md   Environment variable setup and deployment notes
└── package.json   Root convenience scripts for the frontend
```

More detail is available in [Project Structure](./docs/PROJECT_STRUCTURE.md), [Architecture](./docs/ARCHITECTURE.md), [Feature Map](./docs/FEATURES.md), [API Overview](./docs/API_OVERVIEW.md), and the [Development Runbook](./docs/RUNBOOK.md).

## Roles and workspaces

| Role | Main workspace | Typical access |
| --- | --- | --- |
| `user` (patient) | `/dashboard` | Patient services, appointments, health records, pharmacy orders, and care tools |
| `admin` | `/admin` | Platform analytics and operational management |
| `doctor` | `/doctor` | Appointments, patient notes, prescriptions, and doctor tools |
| `pharmacy` | `/pharmacy` | Medicine inventory and pharmacy orders |
| `pathology` | `/pathology` | Lab bookings, tests, and report workflow |
| `hospital` | `/hospital-portal` | Hospital profile and bed availability |

The frontend filters workspace navigation by role and redirects users away from unrelated role workspaces. Role-specific backend endpoints also use JWT authentication and role middleware. This does not replace authorization checks for any new API or feature; keep access control enforced on the backend.

## Features

- Patient tools for finding doctors and care services, booking appointments, tracking health records, managing family health, and ordering medicines.
- Doctor tools for patient registration, appointment management, notes, prescriptions, and diagnosis suggestions.
- Pathology workflows for lab tests, bookings, and report updates.
- Hospital bed and occupancy management with realtime availability updates.
- Pharmacy inventory and order management, including a demo payment flow when Razorpay is not configured.
- Admin analytics and management for users, doctors, appointments, orders, beds, staff, invoices, insurance claims, medicines, ambulances, and departments.
- Realtime chat, notifications, and appointment or bed updates through Socket.IO.
- AI-assisted symptom guidance and prescription analysis. Groq configuration is optional; some workflows have non-AI fallback behavior.
- Optional email, SMS, and Razorpay integrations.

AI-generated health information is informational and should not replace professional medical advice.

## Requirements

- Node.js 26.x (the root, frontend, and backend package manifests specify this version)
- npm
- MongoDB, either local or hosted

## Local setup

### 1. Configure environment files

From the project root in PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

Set `MONGO_URI`, `JWT_SECRET`, and `RECORD_ENCRYPTION_KEY` in `backend/.env`. The defaults in the example are for local development; replace the secrets with your own random values. The frontend example points to `http://localhost:5000` through `NEXT_PUBLIC_API_URL`.

Email, AI, SMS, and payment credentials are optional for local startup. Configure the relevant values in `backend/.env` when you use those integrations. See [Environment Setup](./ENV_SETUP.md) for provider details and deployment configuration. Do not commit `.env` or `.env.local` files.

### 2. Install dependencies

Open two terminals at the project root.

Backend terminal:

```powershell
cd backend
npm.cmd install
```

Frontend terminal:

```powershell
cd frontend
npm.cmd install
```

On macOS or Linux, use `npm install` in place of `npm.cmd install`.

### 3. Start the backend and frontend

In the backend terminal:

```powershell
npm.cmd run dev
```

In the frontend terminal:

```powershell
npm.cmd run dev
```

The frontend is at [http://localhost:3000](http://localhost:3000). The API listens on port 5000 by default; `GET http://localhost:5000/` returns a simple API status message. Keep both processes running while using the app.

The root `package.json` convenience commands (`dev`, `build`, `start`, and `lint`) run **frontend commands only**. Start the backend separately.

## Accounts and demo data

The login page is the available authentication screen. The former `/signup` page has been removed. The backend still exposes `POST /api/auth/register` for patient account creation; it does not accept provider or admin roles. Admins can create admin, doctor, pathology, pharmacy, and hospital accounts from the Admin dashboard's **Create account** tab.

For a local demo database, the backend provides:

```powershell
cd backend
npm.cmd run seed:demo
```

This script inserts or updates demo users and related sample records in the database named by `MONGO_URI`. Use it only with a development database. Demo account details are defined in `backend/scripts/seedDemo.js`.

Other available seed commands are `npm.cmd run seed:doctors` and `npm.cmd run seed:medicines`.

## Main frontend routes

| Route | Purpose |
| --- | --- |
| `/` | Landing page |
| `/login` | Sign in |
| `/forgot-password` and `/reset-password/[token]` | Password recovery |
| `/set-password/[token]` | Patient account password setup from an emailed link (standalone page) |
| `/dashboard` | Patient dashboard |
| `/profile` and `/security` | Account profile and security settings |
| `/doctors` and `/doctors/[id]` | Browse doctors and view a doctor |
| `/booking` | Appointment booking |
| `/lab-tests` and `/hospital` | Patient lab and hospital services |
| `/admin` | Admin workspace |
| `/doctor` | Doctor workspace |
| `/pharmacy` | Patient pharmacy and pharmacy staff workspace |
| `/pathology` | Pathology workspace |
| `/hospital-portal` | Hospital workspace |

Patient health tools are under routes such as `/health`, `/vitals`, `/medical-id`, `/care-plans`, `/vaccinations`, `/reminders`, `/family`, `/prescriptions`, `/reports`, and `/notifications`. Access to workspace routes depends on the signed-in role.

## Backend API groups

The Express server mounts these API groups under `/api`:

`auth`, `dashboard`, `doctors`, `doctor-portal`, `appointments`, `pharmacy`, `blood-donors`, `payment`, `ai`, `health-emi`, `review`, `family`, `chat`, `hospital`, `admin`, `notifications`, `medicine-reminders`, `prescriptions`, `stored-reports`, `vitals`, `medical-profile`, `lab-tests`, `care-plans`, and `vaccinations`.

The detailed [API Overview](./docs/API_OVERVIEW.md) describes their main endpoints and authentication requirements.

## Useful commands

From the project root, these run frontend scripts:

```powershell
npm.cmd run dev
npm.cmd run build
npm.cmd run lint
npm.cmd run start
```

Backend development uses `npm.cmd run dev` from `backend/`; the backend package does not define a lint or test script.

## Data and uploads

MongoDB stores account and application records. Uploaded files are served from the backend's `/uploads` directory. Keep real user and health data out of demo databases, logs, and committed files.
