# MediCare

MediCare is a healthcare services web application. The frontend uses Next.js and React. The backend is an Express API with MongoDB, JWT authentication, and Socket.IO for realtime updates.

## Project structure

```text
.
├── backend/       Express API, MongoDB models, controllers, and integrations
├── frontend/      Next.js App Router application
├── docs/          Supporting project documentation
├── assets/        Project assets
├── ENV_SETUP.md   Environment and deployment notes
└── package.json   Root scripts for the frontend
```

## User roles

| Role | Workspace | Main tasks |
| --- | --- | --- |
| Patient (`user`) | `/dashboard` | Find doctors, request appointments, view prescriptions and health information, order medicines, and book lab tests |
| Admin | `/admin` | Manage users, doctors, appointments, orders, hospitals, medicines, ambulances, and dashboard analytics; create provider accounts |
| Doctor | `/doctor` | Register patients, manage appointment requests and availability, and create notes and prescriptions |
| Pharmacy | `/pharmacy` | Manage medicine inventory and customer orders |
| Pathology | `/pathology` | Manage lab tests, bookings, and reports |
| Hospital | `/hospital-portal` | Update hospital details, bed counts, and occupancy |

The public `/register` page creates an admin account. Doctors can register patients from the doctor workspace, and admins can create admin, doctor, pharmacy, pathology, and hospital accounts. Sign in at `/login` to access the workspace for your role.

## Main features

- Doctor directory and appointment requests. Doctors assign the appointment time and can set dates when they are unavailable.
- Patient medical ID, vitals, vaccinations, care plans, reminders, and prescriptions.
- Doctor patient lists, appointment management, prescriptions, and clinical notes.
- Pharmacy inventory, medicine orders, and optional Razorpay checkout.
- Pathology test listings, patient bookings, and report workflow.
- Hospital bed and occupancy updates.
- Admin operations for users, doctors, appointments, orders, hospitals, medicines, and ambulances.
- Blood donor directory, realtime chat, notifications, and AI-assisted symptom or prescription tools.

The MongoDB database is not populated with demo records on startup. Add records through the app or your database tools.

## Requirements

- Node.js 26.x (as specified by the package manifests)
- npm
- A reachable MongoDB instance, local or hosted

## Local development

### 1. Configure the backend

Create `backend/.env` with your local database and secrets:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/medicare
JWT_SECRET=replace-with-a-long-random-secret
RECORD_ENCRYPTION_KEY=replace-with-a-long-random-secret
FRONTEND_URL=http://localhost:3000
APP_TIME_ZONE=Asia/Kolkata
```

Email is sent through Nodemailer and Gmail SMTP. To enable account emails and password recovery, add:

```env
EMAIL=your-address@gmail.com
EMAIL_PASS=your-gmail-app-password
```

`EMAIL_PASS` should be a Google App Password, not your regular Gmail password. Email settings are optional for starting the server, but email-dependent account flows will fail until they are configured.

Optional integrations:

```env
GROQ_API_KEY=your-groq-api-key
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
```

### 2. Configure the frontend

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

The frontend also defaults to `http://localhost:5000` when opened on localhost, but setting this variable makes the connection explicit. For deployment, set it to the public backend URL.

### 3. Install dependencies

Open two terminals at the project root. In PowerShell, use `npm.cmd` if `npm` is blocked by the local script execution policy.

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

### 4. Start the application

In the backend terminal:

```powershell
npm.cmd run dev
```

In the frontend terminal:

```powershell
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000). The API runs at [http://localhost:5000](http://localhost:5000) by default; its root route returns an API status message. Keep both terminals running.

The root scripts operate on the frontend only. Start the backend separately.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Public landing page |
| `/login` | Sign in |
| `/register` | Admin registration |
| `/forgot-password` and `/reset-password/[token]` | Password recovery |
| `/doctors` and `/doctors/[id]` | Browse doctors |
| `/booking` | Request an appointment |
| `/dashboard` and `/profile` | Patient dashboard and account profile |
| `/admin` and `/admin/register` | Admin workspace and provider account registration |
| `/doctor` | Doctor workspace |
| `/pharmacy` and `/orders` | Pharmacy inventory, pharmacy workspace, and patient orders |
| `/pathology` and `/lab-tests` | Pathology workspace and lab services |
| `/hospital` and `/hospital-portal` | Hospital directory and hospital workspace |
| `/medical-id`, `/vitals`, `/vaccinations`, `/care-plans`, `/reminders`, `/prescriptions` | Patient health tools |
| `/chat`, `/blood-donors`, `/symptoms` | Chat, blood donor directory, and symptom guidance |

Workspace access is role-based in the frontend and protected by JWT role checks in the backend. Keep authorization checks on backend routes when adding features.

## Backend API

The Express server mounts these API groups under `/api`:

`auth`, `dashboard`, `doctors`, `doctor-portal`, `appointments`, `pharmacy`, `blood-donors`, `payment`, `ai`, `review`, `chat`, `hospital`, `admin`, `notifications`, `medicine-reminders`, `prescriptions`, `vitals`, `medical-profile`, `lab-tests`, `care-plans`, and `vaccinations`.

## Useful commands

From the project root, these scripts run frontend commands:

```powershell
npm.cmd run dev
npm.cmd run build
npm.cmd run lint
npm.cmd run start
```

Backend scripts are available from `backend/`:

```powershell
npm.cmd run dev
npm.cmd start
```

## Security and data

- Keep `backend/.env` and `frontend/.env.local` private; do not commit secrets.
- Use long, unique values for `JWT_SECRET` and `RECORD_ENCRYPTION_KEY`.
- Use HTTPS and production credentials when deploying.
- Do not put real patient or health information in logs, screenshots, or source control.
- AI-generated health guidance is informational and does not replace a clinician's assessment.
