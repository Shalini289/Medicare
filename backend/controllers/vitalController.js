const Vital = require("../models/Vital");
const Doctor = require("../models/Doctor");
const mongoose = require("mongoose");
const getCareRelationships = require("../utils/careRelationships");

const getUserId = (req) => req.user.id || req.user._id;

const toNumber = (value) => {
  if (value === "" || value === null || value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const normalizeVital = (body) => ({
  recordedAt: body.recordedAt || new Date(),
  systolic: toNumber(body.systolic),
  diastolic: toNumber(body.diastolic),
  pulse: toNumber(body.pulse),
  oxygen: toNumber(body.oxygen),
  temperature: toNumber(body.temperature),
  bloodSugar: toNumber(body.bloodSugar),
  weight: toNumber(body.weight),
  notes: body.notes?.trim() || "",
});

const getStatus = (vital) => {
  const alerts = [];

  if (vital.systolic >= 140 || vital.diastolic >= 90) alerts.push("High blood pressure");
  if (vital.systolic && vital.systolic < 90) alerts.push("Low blood pressure");
  if (vital.oxygen && vital.oxygen < 94) alerts.push("Low oxygen");
  if (vital.temperature && vital.temperature >= 100.4) alerts.push("Fever");
  if (vital.pulse && (vital.pulse < 50 || vital.pulse > 120)) alerts.push("Pulse out of range");
  if (vital.bloodSugar && vital.bloodSugar > 180) alerts.push("High blood sugar");

  return alerts;
};

const buildSummary = (vitals) => {
  const latest = vitals[0] || null;
  const alerts = latest ? getStatus(latest) : [];

  return {
    count: vitals.length,
    latest,
    alerts,
    advice: alerts.length
      ? "Review these readings with a clinician if they persist or symptoms appear."
      : "Recent readings look stable. Keep tracking regularly.",
  };
};

const getVitalsForUser = async (userId) => {
  const vitals = await Vital.find({ user: userId })
    .sort({ recordedAt: -1 })
    .limit(60);
  return {
    records: vitals,
    summary: buildSummary(vitals),
  };
};

exports.getVitals = async (req, res) => {
  res.json(await getVitalsForUser(getUserId(req)));
};

exports.getPatientVitals = async (req, res) => {
  if (req.user.role !== "doctor" || !mongoose.isValidObjectId(req.params.patientId)) {
    return res.status(403).json({ msg: "Doctor access required" });
  }
  const doctor = await Doctor.findOne({ user: req.user.id }).select("_id");
  if (!doctor) return res.status(403).json({ msg: "Doctor profile not found" });
  const relationships = await getCareRelationships({ doctor: doctor._id, patient: req.params.patientId });
  if (!relationships.some((pair) => pair.patient === String(req.params.patientId) && pair.doctor === String(doctor._id))) {
    return res.status(403).json({ msg: "This patient is not linked to your care" });
  }
  res.json(await getVitalsForUser(req.params.patientId));
};

exports.createVital = async (req, res) => {
  const data = normalizeVital(req.body);
  const hasReading = [
    "systolic",
    "diastolic",
    "pulse",
    "oxygen",
    "temperature",
    "bloodSugar",
    "weight",
  ].some((key) => data[key] !== undefined);

  if (!hasReading) {
    return res.status(400).json({ msg: "Add at least one vital reading" });
  }

  const ranges = {
    systolic: [40, 300], diastolic: [20, 200], pulse: [20, 250], oxygen: [50, 100],
    temperature: [80, 115], bloodSugar: [20, 1000], weight: [1, 500],
  };
  const invalid = Object.entries(ranges).find(([key, [min, max]]) =>
    data[key] !== undefined && (data[key] < min || data[key] > max)
  );
  if (invalid) return res.status(400).json({ msg: `Invalid ${invalid[0]} reading` });
  if (data.systolic !== undefined && data.diastolic !== undefined && data.systolic <= data.diastolic) {
    return res.status(400).json({ msg: "Systolic pressure must be higher than diastolic pressure" });
  }

  const vital = await Vital.create({
    ...data,
    user: getUserId(req),
  });

  res.status(201).json(vital);
};

exports.updateVital = async (req, res) => {
  const data = normalizeVital(req.body);
  const hasReading = ["systolic", "diastolic", "pulse", "oxygen", "temperature", "bloodSugar", "weight"]
    .some((key) => data[key] !== undefined);
  if (!hasReading) return res.status(400).json({ msg: "Add at least one vital reading" });
  const ranges = {
    systolic: [40, 300], diastolic: [20, 200], pulse: [20, 250], oxygen: [50, 100],
    temperature: [80, 115], bloodSugar: [20, 1000], weight: [1, 500],
  };
  const invalid = Object.entries(ranges).find(([key, [min, max]]) =>
    data[key] !== undefined && (data[key] < min || data[key] > max)
  );
  if (invalid) return res.status(400).json({ msg: `Invalid ${invalid[0]} reading` });
  if (data.systolic !== undefined && data.diastolic !== undefined && data.systolic <= data.diastolic) {
    return res.status(400).json({ msg: "Systolic pressure must be higher than diastolic pressure" });
  }
  const vital = await Vital.findOneAndUpdate(
    { _id: req.params.id, user: getUserId(req) },
    data,
    { new: true, runValidators: true }
  );

  if (!vital) {
    return res.status(404).json({ msg: "Vital record not found" });
  }

  res.json(vital);
};

exports.deleteVital = async (req, res) => {
  const vital = await Vital.findOneAndDelete({
    _id: req.params.id,
    user: getUserId(req),
  });

  if (!vital) {
    return res.status(404).json({ msg: "Vital record not found" });
  }

  res.json({ msg: "Vital record deleted" });
};
