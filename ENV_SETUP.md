# Environment setup

Create environment files locally. This repository does not currently include a backend `.env.example` file.

## Backend: `backend/.env`

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/medicare
JWT_SECRET=replace-with-a-long-random-secret
RECORD_ENCRYPTION_KEY=replace-with-a-long-random-secret
FRONTEND_URL=http://localhost:3000
APP_TIME_ZONE=Asia/Kolkata
```

`MONGO_URI` and `JWT_SECRET` are required for the API and authentication. Set a stable, private `RECORD_ENCRYPTION_KEY` for stored medical-record fields. `PORT`, `FRONTEND_URL`, and `APP_TIME_ZONE` have development defaults.

### Nodemailer and Gmail

Email is sent through Nodemailer using Gmail SMTP. Add these variables to enable account and password emails:

```env
EMAIL=your-address@gmail.com
EMAIL_PASS=your-gmail-app-password
```

Use a Google App Password where available; do not use your regular Google account password. The code removes spaces from `EMAIL_PASS` before connecting. Email-dependent flows fail when these credentials are missing or rejected.

### Optional integrations

Groq AI:

```env
GROQ_API_KEY=your-groq-api-key
GROQ_MODEL=openai/gpt-oss-20b
```

Razorpay checkout:

```env
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
```

Generate a matching key pair in Razorpay Dashboard → Account & Settings → API Keys. Use test keys for local testing and live keys only for production. Keep the secret in the backend environment only. The older `RAZORPAY_KEY` and `RAZORPAY_SECRET` names are also supported. Restart the backend after changing `.env`.


## Frontend: `frontend/.env.local`

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

The frontend falls back to `http://localhost:5000` when running on localhost. For deployment, set `NEXT_PUBLIC_API_URL` to the publicly reachable backend URL. Do not use `localhost` for a deployed frontend.

## Deployment

Set the backend variables in the backend hosting environment and `NEXT_PUBLIC_API_URL` in the frontend hosting environment. Use a production MongoDB URI, long random secrets, a valid HTTPS frontend URL in `FRONTEND_URL`, and real provider credentials for any enabled integrations.

Do not commit `.env`, `.env.local`, database connection strings, mail credentials, or integration keys.
