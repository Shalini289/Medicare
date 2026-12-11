const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const DoctorPatient = require("../models/DoctorPatient");
const Notification = require("../models/Notification");
const mongoose = require("mongoose");
const User = require("../models/User");
const { normalizePhone, validatePhone } = require("../utils/phoneValidation");

const AVERAGE_CONSULT_MINUTES = 15;
const APP_TIME_ZONE = process.env.APP_TIME_ZONE || "Asia/Kolkata";

const getToday = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const toMinutes = (time = "00:00") => {
  const [hours, minutes] = String(time).split(":").map(Number);
  return (Number.isFinite(hours) ? hours : 0) * 60 + (Number.isFinite(minutes) ? minutes : 0);
};

const getNowMinutes = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return Number(values.hour || 0) * 60 + Number(values.minute || 0);
};

const buildVideoAccessResponse = (appointment, doctor, nowMinutes) => {
  const startMinutes = toMinutes(appointment.time);
  const duration = Number(doctor.slotDurationMinutes || AVERAGE_CONSULT_MINUTES);
  const endMinutes = startMinutes + duration;

  return {
    allowed: nowMinutes >= startMinutes && nowMinutes < endMinutes,
    appointment: {
      _id: appointment._id,
      date: appointment.date,
      time: appointment.time,
      status: appointment.status,
    },
    patient: {
      name: appointment.patient?.name || appointment.user?.name || appointment.guest?.name || "Patient",
    },
    doctor: {
      _id: doctor._id,
      name: doctor.name,
      specialization: doctor.specialization,
    },
    window: {
      start: appointment.time,
      end: `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`,
      durationMinutes: duration,
    },
  };
};

const bookAppointment = async (req, res) => {
  try {
    const { doctor, date, guest, diseaseSummary } = req.body;

    if (!doctor || !mongoose.isValidObjectId(doctor)) {
      return res.status(400).json({ msg: "Please select a valid doctor" });
    }

    if (!date) {
      return res.status(400).json({ msg: "Please choose a preferred appointment date" });
    }

    const today = getToday();

    if (date < today) {
      return res.status(400).json({ msg: "Please choose today or a future date" });
    }

    const doctorProfile = await Doctor.findById(doctor).select("unavailableDates");
    if (!doctorProfile) {
      return res.status(404).json({ msg: "Doctor not found" });
    }
    if (doctorProfile.unavailableDates?.includes(date)) {
      return res.status(400).json({ msg: "This doctor is unavailable on the selected date" });
    }

    if (!req.user && (!guest?.name?.trim() || !guest?.email?.trim() || !guest?.phone?.trim() || !diseaseSummary?.trim())) {
      return res.status(400).json({ msg: "Name, email, phone, and disease summary are required" });
    }
    const guestPhone = req.user ? "" : normalizePhone(guest.phone);
    const phoneError = req.user ? "" : validatePhone(guestPhone, "Phone", { required: true });
    if (phoneError) return res.status(400).json({ msg: phoneError });
    if (!req.user && !/^[^\s@]*\d[^\s@]*@gmail\.com$/i.test(guest.email.trim())) {
      return res.status(400).json({ msg: "Use a Gmail address with at least one digit before @gmail.com" });
    }
    const appointment = await Appointment.create({
      ...req.body,
      doctor,
      date,
      time: undefined,
      patient: req.user?.id,
      user: req.user?.id,
      guest: req.user ? undefined : { name: guest.name.trim(), email: guest.email.trim().toLowerCase(), phone: guestPhone },
      diseaseSummary: diseaseSummary?.trim() || "",
      approvalStatus: "pending",
    });

    if (req.user) {
      try {
        await DoctorPatient.updateOne(
          { doctor, patient: req.user.id },
          { $setOnInsert: { doctor, patient: req.user.id } },
          { upsert: true }
        );
      } catch (linkError) {
        if (linkError.code !== 11000) throw linkError;
      }
      await Notification.create({
        user: req.user.id,
        title: "Appointment request received",
        message: `Your appointment request for ${date} was sent to the doctor. The doctor will confirm the time.`,
        type: "appointment",
      });
    }

    res.json(appointment);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ msg: "This slot is already booked" });
    }

    res.status(400).json({ msg: err.message || "Appointment could not be booked" });
  }
};

const getMyAppointments = async (req, res) => {
  const data = await Appointment.find({ user: req.user.id })
    .populate("doctor");

  res.json(data);
};

const checkVideoCallAccess = async (req, res) => {
  const doctorId = req.query.doctor;

  if (!doctorId || !mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({ msg: "Valid doctor is required" });
  }

  const doctor = await Doctor.findById(doctorId).select("name specialization user slotDurationMinutes");

  if (!doctor) {
    return res.status(404).json({ msg: "Doctor not found" });
  }

  const today = getToday();
  const nowMinutes = getNowMinutes();
  const query = {
    doctor: doctorId,
    date: today,
    status: "booked",
    approvalStatus: "approved",
    time: { $exists: true, $ne: "" },
  };

  if (req.user.role === "doctor") {
    if (String(doctor.user || "") !== String(req.user.id)) {
      return res.status(403).json({ msg: "This doctor profile is not linked to your account" });
    }
  } else {
    query.$or = [
      { user: req.user.id },
      { patient: req.user.id },
    ];
  }

  const appointments = await Appointment.find(query)
    .populate("user patient", "name email")
    .sort({ time: 1 });
  const activeAppointment = appointments.find((appointment) => {
    const startMinutes = toMinutes(appointment.time);
    const endMinutes = startMinutes + Number(doctor.slotDurationMinutes || AVERAGE_CONSULT_MINUTES);
    return nowMinutes >= startMinutes && nowMinutes < endMinutes;
  });

  if (activeAppointment) {
    return res.json(buildVideoAccessResponse(activeAppointment, doctor, nowMinutes));
  }

  const nextAppointment = appointments.find((appointment) => toMinutes(appointment.time) > nowMinutes) || null;
  const lastAppointment = [...appointments].reverse().find((appointment) => {
    const endMinutes = toMinutes(appointment.time) + Number(doctor.slotDurationMinutes || AVERAGE_CONSULT_MINUTES);
    return endMinutes <= nowMinutes;
  }) || null;
  const referenceAppointment = nextAppointment || lastAppointment || appointments[0] || null;

  if (!referenceAppointment) {
    return res.json({
      allowed: false,
      msg: req.user.role === "doctor"
        ? "No booked appointment is scheduled for your current slot."
        : "You can start a video call only during your booked appointment slot.",
    });
  }

  const response = buildVideoAccessResponse(referenceAppointment, doctor, nowMinutes);
  response.allowed = false;
  response.msg = nextAppointment
    ? `Video call will open at ${nextAppointment.time}.`
    : "Your booked video call slot has already ended.";

  res.json(response);
};

const getDoctorDateAvailability = async (req, res) => {
  const { doctorId, date } = req.params;

  if (date < getToday()) {
    return res.status(400).json({ msg: "Please choose today or a future date" });
  }

  const doctor = await Doctor.findById(doctorId).select("unavailableDates");
  if (!doctor) return res.status(404).json({ msg: "Doctor not found" });
  res.json({ unavailableDate: Boolean(doctor.unavailableDates?.includes(date)) });
};

const cancelAppointment = async (req, res) => {
  const appt = await Appointment.findById(req.params.id);

  if (!appt) {
    return res.status(404).json({ msg: "Appointment not found" });
  }

  if (appt.user.toString() !== req.user.id) {
    return res.status(403).json({ msg: "Not authorized" });
  }

  appt.status = "cancelled";
  await appt.save();
  await Notification.create({
    user: req.user.id,
    title: "Appointment cancelled",
    message: appt.time
      ? `Appointment on ${appt.date} at ${appt.time} was cancelled`
      : `Appointment request for ${appt.date} was cancelled`,
    type: "appointment",
  });

  res.json({ msg: "Cancelled" });
};

module.exports = {
  bookAppointment,
  getMyAppointments,
  checkVideoCallAccess,
  getDoctorDateAvailability,
  cancelAppointment
};
