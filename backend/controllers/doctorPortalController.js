const Appointment = require("../models/Appointment");
const crypto = require("crypto");
const Doctor = require("../models/Doctor");
const DoctorPatient = require("../models/DoctorPatient");
const DoctorNote = require("../models/DoctorNote");
const MedicalProfile = require("../models/MedicalProfile");
const Notification = require("../models/Notification");
const Prescription = require("../models/Prescription");
const User = require("../models/User");
const sendEmail = require("../utils/sendEmail");
const { normalizePhone, validatePhone } = require("../utils/phoneValidation");
const { decryptList } = require("../utils/fieldCrypto");
const getCareRelationships = require("../utils/careRelationships");

const getToday = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: process.env.APP_TIME_ZONE || "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const validatePassword = require("../utils/passwordValidation");

const diagnosisRules = [
  {
    keywords: ["fever", "cough", "cold", "throat", "runny"],
    label: "Upper respiratory infection pattern",
    plan: "Check temperature, oxygen saturation, throat findings, hydration, and red flags.",
  },
  {
    keywords: ["chest", "breath", "breathing", "palpitation"],
    label: "Cardiorespiratory concern",
    plan: "Assess vitals, ECG need, oxygen saturation, pain severity, and emergency risk.",
  },
  {
    keywords: ["sugar", "diabetes", "thirst", "urination", "fatigue"],
    label: "Diabetes or glycemic control concern",
    plan: "Review glucose logs, HbA1c, medications, diet, and hypoglycemia symptoms.",
  },
  {
    keywords: ["headache", "migraine", "nausea", "vision", "light"],
    label: "Headache or migraine pattern",
    plan: "Check neurological red flags, onset pattern, triggers, and medication overuse.",
  },
  {
    keywords: ["stomach", "abdominal", "vomit", "diarrhea", "pain"],
    label: "Gastrointestinal concern",
    plan: "Assess hydration, stool changes, abdominal exam, fever, and duration.",
  },
];

const ensureDoctorProfile = async (userId) => {
  let doctor = await Doctor.findOne({ user: userId });

  if (doctor) return doctor;

  const user = await User.findById(userId);
  if (!user || user.role !== "doctor") return null;

  doctor = await Doctor.create({
    user: user._id,
    name: user.name || "Doctor",
    specialization: "General Physician",
    hospital: "MediCare Online Clinic",
    city: "",
    address: "",
    about: `${user.name || "This doctor"} is available for appointments, patient notes, prescriptions, and digital consultations.`,
    experience: 0,
    fees: 0,
    image: "/doctor-hero.png",
    availability: "Online consultation",
    availableToday: true,
    availabilitySchedule: [
      { day: "Monday", startTime: "09:00", endTime: "17:00", mode: "both" },
      { day: "Wednesday", startTime: "09:00", endTime: "17:00", mode: "both" },
      { day: "Friday", startTime: "09:00", endTime: "17:00", mode: "both" },
    ],
  });

  return doctor;
};

const getDoctorId = async (req) => {
  if (req.user?.role === "doctor") {
    const ownDoctor = await ensureDoctorProfile(req.user.id);
    return ownDoctor?._id;
  }

  if (req.query.doctorId || req.body.doctorId) {
    return req.query.doctorId || req.body.doctorId;
  }

  const doctor = await Doctor.findOne().sort({ name: 1 });
  return doctor?._id;
};

const cleanMedicines = (medicines = []) =>
  medicines
    .map((item) => ({
      name: item.name?.trim(),
      dosage: item.dosage?.trim() || "",
      frequency: item.frequency?.trim() || "",
      duration: item.duration?.trim() || "",
      instructions: item.instructions?.trim() || "",
    }))
    .filter((item) => item.name);

const createPrescriptionCode = () => {
  const timePart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `RX-${timePart}-${randomPart}`;
};

const buildDiagnosisSuggestions = (text = "") => {
  const normalized = text.toLowerCase();
  const matches = diagnosisRules.filter((item) =>
    item.keywords.some((keyword) => normalized.includes(keyword))
  );

  const suggestions = matches.length ? matches : [{
    label: "General clinical review",
    plan: "Review symptoms, vitals, history, current medicines, allergies, and follow-up needs.",
  }];

  return {
    suggestions: suggestions.map((item) => item.label),
    carePlan: suggestions.map((item) => item.plan),
    urgency: normalized.includes("chest") || normalized.includes("breath") ? "high" : "routine",
    disclaimer: "AI suggestions are for clinical decision support and do not replace doctor judgement.",
  };
};

const buildPatientRows = async (doctorId, appointments, registeredPatients = []) => {
  const patientById = new Map();
  appointments.forEach((appointment) => {
    if (appointment.user?._id) patientById.set(appointment.user._id.toString(), appointment.user);
  });
  registeredPatients.forEach((link) => {
    if (link.patient?._id) patientById.set(link.patient._id.toString(), link.patient);
  });
  const patientIds = [...patientById.keys()];
  const [profiles, prescriptions, notes] = await Promise.all([
    MedicalProfile.find({ user: { $in: patientIds } }),
    Prescription.find({ user: { $in: patientIds } }).sort({ issuedDate: -1 }),
    DoctorNote.find({ doctor: doctorId, patient: { $in: patientIds } }).sort({ createdAt: -1 }),
  ]);

  return patientIds.map((id) => {
    const appointmentList = appointments.filter((item) => item.user?._id?.toString() === id);
    const patient = patientById.get(id);
    const profile = profiles.find((item) => item.user.toString() === id);
    const patientPrescriptions = prescriptions.filter((item) => item.user.toString() === id);
    const patientNotes = notes.filter((item) => item.patient.toString() === id);

    return {
      _id: id,
      name: patient?.name || "Patient",
      email: patient?.email || "",
      phone: patient?.phone || "",
      appointmentCount: appointmentList.length,
      lastVisit: appointmentList[0]?.date || "",
      conditions: decryptList(profile?.conditions || []),
      allergies: decryptList(profile?.allergies || []),
      currentMedications: decryptList(profile?.currentMedications || []),
      prescriptions: patientPrescriptions.length,
      notes: patientNotes.length,
    };
  });
};

exports.getDoctorDashboard = async (req, res) => {
  const doctorId = await getDoctorId(req);

  if (!doctorId) {
    return res.status(404).json({ msg: "Doctor not found" });
  }

  const [doctor, appointments, registeredPatients] = await Promise.all([
    Doctor.findById(doctorId),
    Appointment.find({ doctor: doctorId })
      .populate("user", "name email phone")
      .populate("patient", "name email phone")
      .populate("doctor", "name specialization hospital availabilitySchedule availableToday")
      .sort({ date: -1, time: 1 }),
    DoctorPatient.find({ doctor: doctorId }).populate("patient", "name email phone"),
  ]);

  if (!doctor) {
    return res.status(404).json({ msg: "Doctor not found" });
  }

  const patients = await buildPatientRows(doctorId, appointments, registeredPatients);
  const today = new Date().toISOString().slice(0, 10);

  res.json({
    doctor,
    stats: {
      appointments: appointments.length,
      todayAppointments: appointments.filter((item) => item.date === today && item.status === "booked" && item.approvalStatus === "approved").length,
      patients: patients.length,
      completed: appointments.filter((item) => item.status === "completed").length,
    },
    appointments,
    patients,
  });
};

exports.registerDoctorPatient = async (req, res) => {
  const name = req.body.name?.trim();
  const email = req.body.email?.trim().toLowerCase();
  const password = req.body.password;
  const phone = normalizePhone(req.body.phone);

  if (!name || name.length < 2 || !/^[a-zA-Z\s.'-]+$/.test(name)) {
    return res.status(400).json({ msg: "Enter a valid patient name" });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ msg: "Enter a valid patient email address" });
  }
  const passwordError = validatePassword(password);
  if (passwordError) return res.status(400).json({ msg: passwordError });

  const phoneError = validatePhone(phone, "Phone", { required: false });
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const doctorId = await getDoctorId(req);
  if (!doctorId) return res.status(404).json({ msg: "Doctor profile not found" });

  let patient = await User.findOne({ email });
  let created = false;
  let emailSent;

  if (patient && patient.role !== "user") {
    return res.status(409).json({ msg: "That email address belongs to a provider account" });
  }

  if (patient && !(await getCareRelationships({ doctor: doctorId, patient: patient._id })).length) {
    return res.status(403).json({ msg: "This patient must first book an appointment with you." });
  }

  if (!patient) {
    patient = new User({
      name,
      email,
      phone,
      password,
      role: "user",
    });
    await patient.save();
    created = true;

    emailSent = await sendEmail(
      patient.email,
      "Your MediCare patient account is ready",
      `Dr. ${req.user.name || "your doctor"} created your MediCare patient account. Sign in with this email address and password:\n\nEmail: ${patient.email}\nPassword: ${password}\n\nFor your security, please change your password after you log in.`
    );
    if (!emailSent) {
      await User.deleteOne({ _id: patient._id });
      return res.status(503).json({ msg: "The patient account email could not be sent. No account was created; check email configuration and try again." });
    }
  }

  await DoctorPatient.findOneAndUpdate(
    { doctor: doctorId, patient: patient._id },
    { $set: { source: "registered" }, $setOnInsert: { doctor: doctorId, patient: patient._id } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.status(created ? 201 : 200).json({
    patient: { _id: patient._id, name: patient.name, email: patient.email, phone: patient.phone || "" },
    created,
    emailSent,
    msg: created ? "Patient account created and login password emailed" : "Existing patient added to your patient list; their password was not changed",
  });
};

exports.updateAvailability = async (req, res) => {
  const doctorId = await getDoctorId(req);
  const unavailableDates = Array.isArray(req.body.unavailableDates)
    ? [...new Set(req.body.unavailableDates.filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)))].sort()
    : [];
  const doctor = await Doctor.findByIdAndUpdate(
    doctorId,
    {
      availableToday: Boolean(req.body.availableToday),
      availability: req.body.availability?.trim() || "",
      availabilitySchedule: Array.isArray(req.body.availabilitySchedule) ? req.body.availabilitySchedule : [],
      unavailableDates,
      slotDurationMinutes: Number(req.body.slotDurationMinutes) || 30,
    },
    { new: true, runValidators: true }
  );

  if (!doctor) {
    return res.status(404).json({ msg: "Doctor not found" });
  }

  res.json(doctor);
};

exports.scheduleAppointment = async (req, res) => {
  const doctorId = await getDoctorId(req);
  const { patientId, date, time } = req.body;

  if (!patientId || !date || !time) {
    return res.status(400).json({ msg: "Patient, date, and time are required" });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < getToday()) {
    return res.status(400).json({ msg: "Please choose today or a future appointment date" });
  }

  const doctor = await Doctor.findById(doctorId).select("unavailableDates");
  if (!doctor) return res.status(404).json({ msg: "Doctor not found" });
  if (doctor.unavailableDates?.includes(date)) {
    return res.status(400).json({ msg: "You marked this date as unavailable" });
  }

  const patient = await User.findById(patientId);
  if (!patient) {
    return res.status(404).json({ msg: "Patient not found" });
  }

  try {
    const appointment = await Appointment.create({
      user: patientId,
      patient: patientId,
      doctor: doctorId,
      date,
      time,
      status: req.body.status || "booked",
    });

    await Notification.create({
      user: patientId,
      title: "Appointment scheduled",
      message: `Your appointment is scheduled for ${date} at ${time}`,
      type: "appointment",
    });

    res.status(201).json(appointment);
  } catch {
    res.status(400).json({ msg: "Slot already booked" });
  }
};

exports.updateAppointmentStatus = async (req, res) => {
  const doctorId = await getDoctorId(req);
  const appointment = await Appointment.findOneAndUpdate(
    { _id: req.params.id, doctor: doctorId },
    { status: req.body.status },
    { new: true, runValidators: true }
  );

  if (!appointment) {
    return res.status(404).json({ msg: "Appointment not found" });
  }

  res.json(appointment);
};

exports.approveGuestAppointment = async (req, res) => {
  const doctorId = await getDoctorId(req);
  const time = req.body.time?.trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time || "")) {
    return res.status(400).json({ msg: "Choose a valid appointment time" });
  }

  const appointment = await Appointment.findOne({ _id: req.params.id, doctor: doctorId, approvalStatus: "pending", status: "booked" });
  if (!appointment) return res.status(404).json({ msg: "Pending appointment request not found" });

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.APP_TIME_ZONE || "Asia/Kolkata",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const currentTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: process.env.APP_TIME_ZONE || "Asia/Kolkata",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(new Date());
  if (appointment.date < today || (appointment.date === today && time <= currentTime)) {
    return res.status(400).json({ msg: "Choose a future appointment time" });
  }

  const doctor = await Doctor.findById(doctorId).select("unavailableDates");
  if (!doctor) return res.status(404).json({ msg: "Doctor not found" });
  if (doctor.unavailableDates?.includes(appointment.date)) {
    return res.status(400).json({ msg: "You marked this date as unavailable" });
  }

  const slotTaken = await Appointment.exists({
    _id: { $ne: appointment._id }, doctor: doctorId, date: appointment.date, time,
    status: "booked", approvalStatus: "approved",
  });
  if (slotTaken) return res.status(409).json({ msg: "This time is already assigned to another appointment" });

  const isGuest = Boolean(appointment.guest?.email && !appointment.user);
  let patient = isGuest
    ? await User.findOne({ email: appointment.guest.email.toLowerCase() })
    : await User.findById(appointment.user || appointment.patient);
  let emailSent;
  let setupUrl;
  let createdPatient = false;
  if (!patient) {
    if (!isGuest) return res.status(404).json({ msg: "Patient account not found" });
    patient = await User.create({ name: appointment.guest.name, email: appointment.guest.email.toLowerCase(), phone: appointment.guest.phone, password: crypto.randomBytes(18).toString("base64url") + "Aa1", role: "user" });
    createdPatient = true;
    const resetToken = patient.createPasswordResetToken();
    await patient.save({ validateBeforeSave: false });
    const frontendUrl = (process.env.FRONTEND_URL || process.env.CLIENT_URL || req.get("origin") || "http://localhost:3000").replace(/\/$/, "");
    setupUrl = `${frontendUrl}/set-password/${resetToken}`;
    emailSent = await sendEmail(patient.email, "Your MediCare appointment is confirmed", `Your appointment is confirmed for ${appointment.date} at ${time}. Create your patient account password using this link (expires in 15 minutes):\n\n${setupUrl}`);
  } else if (patient.role !== "user") {
    return res.status(409).json({ msg: "That email address belongs to a provider account" });
  }

  if (isGuest) {
    appointment.user = patient._id;
    appointment.patient = patient._id;
  }
  appointment.time = time;
  appointment.approvalStatus = "approved";
  await appointment.save();
  await Notification.create({
    user: appointment.user || patient._id,
    title: "Appointment time confirmed",
    message: `Your appointment is confirmed for ${appointment.date} at ${time}.`,
    type: "appointment",
  });
  req.app.get("io")?.emit("slotBooked", appointment);
  res.json({
    appointment,
    patient: { _id: patient._id, name: patient.name, email: patient.email },
    emailSent,
    setupUrl: emailSent ? undefined : setupUrl,
    existingAccount: !createdPatient,
    createdPatient,
  });
};

exports.createDoctorNote = async (req, res) => {
  const doctorId = await getDoctorId(req);

  if (!req.body.patientId) {
    return res.status(400).json({ msg: "Patient is required" });
  }

  const note = await DoctorNote.create({
    doctor: doctorId,
    patient: req.body.patientId,
    appointment: req.body.appointmentId || undefined,
    type: req.body.type || "consultation",
    title: req.body.title?.trim() || "Clinical note",
    transcript: req.body.transcript?.trim() || "",
    summary: req.body.summary?.trim() || "",
    diagnosisSuggestions: Array.isArray(req.body.diagnosisSuggestions) ? req.body.diagnosisSuggestions : [],
    plan: req.body.plan?.trim() || "",
  });

  res.status(201).json(note);
};

exports.createPatientPrescription = async (req, res) => {
  const doctorId = await getDoctorId(req);
  const doctor = await Doctor.findById(doctorId);
  const medicines = cleanMedicines(req.body.medicines);

  if (!req.body.patientId) {
    return res.status(400).json({ msg: "Patient is required" });
  }

  if (medicines.length === 0) {
    return res.status(400).json({ msg: "Add at least one medicine" });
  }

  const prescription = await Prescription.create({
    user: req.body.patientId,
    doctor: doctorId,
    issuedBy: req.user.id,
    prescriptionCode: createPrescriptionCode(),
    doctorName: req.body.doctorName?.trim() || doctor?.name || "",
    diagnosis: req.body.diagnosis?.trim() || "",
    issuedDate: req.body.issuedDate || new Date(),
    validUntil: req.body.validUntil || undefined,
    followUpDate: req.body.followUpDate || undefined,
    medicines,
    patientInstructions: req.body.patientInstructions?.trim() || "",
    digitalSignature: req.body.digitalSignature?.trim() || doctor?.name || "Digital doctor signature",
    notes: req.body.notes?.trim() || "",
    status: "active",
  });

  await Notification.create({
    user: req.body.patientId,
    title: "New digital prescription",
    message: `${prescription.doctorName || "Doctor"} issued a prescription for ${medicines.length} medicine${medicines.length === 1 ? "" : "s"}.`,
    type: "system",
  });

  res.status(201).json(prescription);
};

exports.getDiagnosisSuggestions = async (req, res) => {
  const text = req.body.symptoms || req.body.notes || "";

  if (!text.trim()) {
    return res.status(400).json({ msg: "Clinical notes or symptoms are required" });
  }

  res.json(buildDiagnosisSuggestions(text));
};
