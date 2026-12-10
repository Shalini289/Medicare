# MediCare frontend

This is the Next.js App Router application for MediCare. It lives in `frontend/`; the Express API is a separate project in `../backend/` and must be started in its own terminal.

For full project setup, environment variables, roles, and backend instructions, see the [main project README](../README.md) and [environment setup guide](../ENV_SETUP.md).

## Run locally

From this directory, install dependencies and start the frontend:

```powershell
npm.cmd install
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000). Configure `NEXT_PUBLIC_API_URL` in `.env.local` to point to the running backend (by default `http://localhost:5000`).

## Available scripts

| Command | Purpose |
| --- | --- |
| `npm.cmd run dev` | Start Next.js in development mode with Webpack |
| `npm.cmd run build` | Build the production frontend |
| `npm.cmd run start` | Serve a production build |
| `npm.cmd run lint` | Run ESLint |
