# Feature Map

This file groups MediCare features by user role and product area.

## Patient Features

- Dashboard overview
- Doctor browsing
- Appointment booking
- Live appointment queue with tokens and wait time
- AI symptom checker
- AI prescription analyzer
- Health EMI eligibility prediction
- Offline clinic visit capture and sync
- Voice-based rural assistant with speech input and spoken guidance
- Health dashboard
- Vitals tracking
- Medical ID
- Emergency contacts
- Blood donor search
- Family members
- Vaccination tracker
- Care plans
- Medicine reminders
- Prescriptions
- Pharmacy orders
- Chat
- Notifications
- Find care by location
- Hospital bed availability
- Video call page

## Admin Features

- Database-backed analytics
- Create admin, doctor, pathology, pharmacy, and hospital accounts
- User management
- Doctor management
- Appointment tracking
- Pharmacy inventory management
- Order tracking
- Hospital bed management
- Staff management
- Billing invoices
- Insurance claims
- Ambulance management
- Department management
- Cross-module records view

## Doctor Features

- Doctor-only portal
- Register or link patient accounts to the doctor's patient list
- Email new patients a one-time password setup link
- Auto-created doctor profile if missing
- Appointment dashboard
- Availability management
- Patient list
- Doctor notes
- Digital prescription creation
- Diagnosis suggestions
- Appointment status updates
- Live queue updates when appointments are completed or cancelled
- Offline-to-online clinic mode for local visit capture and note sync

## Pathology Features

- Pathology-only portal
- Lab booking queue
- Sample collected/report ready status
- Pathology notes
- Report summary
- Lab test creation
- Lab test editing

## Hospital Features

- Hospital-only portal
- Hospital profile
- Total and occupied bed update
- ICU, oxygen, and general bed tracking
- Realtime bed availability update

## Pharmacy Features

- Medicine catalog
- Barcode lookup
- Customer medicine orders
- Pharmacy staff order management
- Inventory CRUD
- Low stock alerts

## AI Features

- Health-only symptom checker
- AI prescription analysis with OCR and medication safety review
- Health EMI scoring and repayment plan suggestions
- Voice assistant backed by health-only symptom guidance
- Diagnosis suggestion support inside doctor portal
- Advanced Care roadmap page

## Advanced Care Roadmap

The Advanced Care page documents product-level enhancements:

- AI Symptom Checker
- Smart Appointment Queue (live)
- Emergency One-Tap Health Share
- AI Prescription Analyzer (live)
- Family Health Dashboard
- Health EMI Eligibility Predictor (live)
- Doctor Availability Prediction
- Voice-Based Rural Assistant (live)
- Medicine Reminder + Adherence
- Offline-to-Online Clinic System (live)

## Realtime Features

- Chat
- Notifications
- Hospital bed updates
- Appointment queue updates
- Operational updates through Socket.io

## Payments and Communication

- Razorpay payment order creation and verification
- Email through SMTP, Brevo, Gmail, SendGrid, or Resend
- Optional Twilio SMS alerts
