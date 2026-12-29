# MediCare

**Live demo** — [Open MediCare](https://doctor-appointment-pearl-six.vercel.app/)

MediCare is a full-stack healthcare services platform that brings patient care and provider operations into one web application. Patients can find doctors, request appointments, manage health information, order medicines, and book lab tests. Doctors and other healthcare staff use dedicated workspaces to manage their part of the care process.

The frontend uses Next.js and React. The backend is a Node.js and Express API with MongoDB, JWT authentication, and Socket.IO for realtime updates.

## System architecture

![MediCare system architecture](assets/image1.png)

The browser loads the Next.js application, which calls the Express API through frontend service modules. The API routes pass requests through middleware for authentication, role checks, and other shared concerns. Controllers apply business rules and use Mongoose models to read and write MongoDB documents. Socket.IO provides a live connection for features such as chat and notifications. Scheduled backend jobs handle reminders and cleanup.

The backend also connects to optional services for AI assistance, payments, and email when configured. Prescription and report processing can use PDF parsing and image OCR in the backend. See [architecture notes](docs/ARCHITECTURE.md) for more detail.

## AI architecture

![MediCare AI architecture](assets/medicare-ai-architecture.png)

The diagram shows how report analysis, prescription analysis, and symptom checking use LangGraph, LangChain, local RAG retrieval, and optional Groq explanations. See the [agent workflow documentation](docs/REPORT_AGENTS.md) for setup and safety boundaries.

## Use case diagram

![MediCare use case diagram](assets/image.png)

The diagram shows the main roles and the tasks available in their workspaces. Patients and doctors interact through appointments and care records. Pharmacy, pathology, and hospital staff manage their respective services, while administrators oversee platform operations.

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

- Node.js 26.x and npm (the package manifests specify Node.js 26.x)
- MongoDB Community Server running locally, or a MongoDB Atlas connection string
- MongoDB Compass is optional and can be used to inspect the database

## Local development

### 1. Start MongoDB

On Windows, install [MongoDB Community Server](https://www.mongodb.com/try/download/community) using the MSI installer and keep **Install MongoD as a Service** enabled. You can also install Compass from the installer. Check that the MongoDB service is running in `services.msc`.

To inspect the local database in Compass, connect to `mongodb://localhost:27017`. The `medicare` database will appear after the application writes data. For an Atlas deployment, use its connection string in `MONGO_URI` instead.

### 2. Configure the backend

Create `backend/.env` with your local database and secrets:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/medicare
JWT_SECRET=replace-with-a-long-random-secret
RECORD_ENCRYPTION_KEY=replace-with-a-long-random-secret
FRONTEND_URL=http://localhost:3000
APP_TIME_ZONE=Asia/Kolkata
```

Email is sent through Nodemailer and Gmail SMTP. Configure it for admin registration, account emails, and password recovery:

```env
EMAIL=your-address@gmail.com
EMAIL_PASS=your-gmail-app-password
```

`EMAIL_PASS` should be a Google App Password, not your regular Gmail password. The server can start without email settings, but public admin registration fails if its email cannot be sent.

Optional integrations:

```env
GROQ_API_KEY=your-groq-api-key
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
```

### 3. Configure the frontend

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

The frontend also defaults to `http://localhost:5000` when opened on localhost, but setting this variable makes the connection explicit. For deployment, set it to the public backend URL.

### 4. Install dependencies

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

### 5. Start the application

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

### 6. Try the application

1. Open `/register` to create an admin account. Use a Gmail address containing at least one digit before `@gmail.com` and a password with at least eight characters, including uppercase, lowercase, and a number. Configure email first.
2. Sign in at `/login`. Use the admin workspace to create provider accounts. Doctors can register patients from the doctor workspace.
3. Sign in with the relevant account to explore its workspace. A new database has no demo records, so create accounts and records before testing booking and provider workflows.

If the backend reports a MongoDB connection error, check the service and `MONGO_URI`. If the frontend cannot reach the API, confirm the backend is running on port 5000 and check `NEXT_PUBLIC_API_URL`. Restart the affected server after changing its environment file.

See [environment setup](ENV_SETUP.md) and the [development runbook](docs/RUNBOOK.md) for additional configuration and troubleshooting.

### Optional multi-agent report analysis

Report analysis, prescription analysis and the symptom checker support LangChain, LangGraph and local retrieval-augmented generation (RAG). To enable AI explanations, configure `GROQ_API_KEY` in `backend/.env` and run `npm.cmd run setup:report-model` from `backend/` after installing dependencies. See [agent setup and architecture](docs/REPORT_AGENTS.md) for the workflows, privacy controls and tests.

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
