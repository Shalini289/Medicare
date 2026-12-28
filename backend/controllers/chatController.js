const Chat = require("../models/Chat");
const Doctor = require("../models/Doctor");
const publishNotification = require("../utils/publishNotification");
const User = require("../models/User");
const mongoose = require("mongoose");
const getBookedChatRelationships = require("../utils/bookedChatRelationships");

const pairQuery = (doctor, doctorUser, patient) => ({
  doctor,
  $or: [
    { sender: patient, receiver: doctorUser },
    { sender: doctorUser, receiver: patient },
    { sender: patient, receiver: null },
  ],
});

const getOwnDoctor = (userId) => Doctor.findOne({ user: userId });

const getThreads = async (req, res) => {
  const userId = req.user.id;
  if (req.user.role === "doctor") {
    const doctor = await getOwnDoctor(userId);
    if (!doctor) return res.status(404).json({ msg: "Doctor profile not found" });
    const pairs = await getBookedChatRelationships({ doctor: doctor._id });
    const patients = await User.find({ _id: { $in: pairs.map((pair) => pair.patient) }, role: "user" })
      .select("name email phone").sort({ name: 1 });
    return res.json(patients.map((patient) => ({
      _id: patient._id, type: "patient", name: patient.name || "Patient",
      subtitle: patient.email || "Patient", patient,
    })));
  }
  if (req.user.role !== "user") return res.status(403).json({ msg: "Chat is available to patients and doctors only" });

  const pairs = await getBookedChatRelationships({ patient: userId });
  const doctors = await Doctor.find({ _id: { $in: pairs.map((pair) => pair.doctor) }, user: { $ne: null } })
    .sort({ specialization: 1, name: 1 });
  return res.json(doctors.map((doctor) => ({
    _id: doctor._id, type: "doctor", name: doctor.name,
    subtitle: doctor.specialization || doctor.hospital || "Doctor", doctor,
  })));
};

const resolvePair = async (user, doctorId, patientId) => {
  if (user.role === "doctor") {
    if (typeof patientId !== "string" || !mongoose.isValidObjectId(patientId)) return null;
    const doctor = await getOwnDoctor(user.id);
    if (!doctor) return null;
    const patient = await User.findOne({ _id: patientId, role: "user" }).select("_id");
    if (!patient) return null;
    const pairs = await getBookedChatRelationships({ doctor: doctor._id, patient: patient._id });
    return pairs.length ? { doctor: doctor._id, doctorUser: user.id, patient: patient._id } : null;
  }
  if (user.role !== "user" || typeof doctorId !== "string" || !mongoose.isValidObjectId(doctorId)) return null;
  const doctor = await Doctor.findById(doctorId).select("user");
  if (!doctor?.user) return null;
  const doctorUser = await User.findOne({ _id: doctor.user, role: "doctor" }).select("_id");
  if (!doctorUser) return null;
  const pairs = await getBookedChatRelationships({ doctor: doctor._id, patient: user.id });
  return pairs.length ? { doctor: doctor._id, doctorUser: doctorUser._id, patient: user.id } : null;
};

const getMessages = async (req, res) => {
  const pair = await resolvePair(req.user, req.query.doctor, req.query.patient);
  if (!pair) return res.status(403).json({ msg: "Select a doctor or patient from your appointment bookings" });
  const messages = await Chat.find(pairQuery(pair.doctor, pair.doctorUser, pair.patient))
    .populate("sender receiver", "name role")
    .populate("doctor", "name specialization image hospital")
    .sort({ createdAt: 1 });
  return res.json(messages);
};

const sendMessage = async (req, res) => {
  if (typeof req.body.message !== "string" || !req.body.message.trim() || req.body.message.length > 4000) {
    return res.status(400).json({ msg: "Enter a message of up to 4,000 characters" });
  }
  const pair = await resolvePair(req.user, req.body.doctor || req.body.receiverDoctor, req.body.receiver);
  if (!pair) return res.status(403).json({ msg: "You can only message doctors or patients from your appointment bookings" });
  const receiver = req.user.role === "doctor" ? pair.patient : pair.doctorUser;
  const msg = await Chat.create({
    sender: req.user.id, receiver, doctor: pair.doctor, message: req.body.message.trim(),
  });
  const populated = await msg.populate([
    { path: "sender receiver", select: "name role" },
    { path: "doctor", select: "name specialization image hospital" },
  ]);
  const io = req.app.get("io");
  io?.to(`user:${req.user.id}`).to(`user:${receiver}`).emit("receiveMessage", populated);
  await publishNotification(io, {
    user: receiver, title: "New chat message", message: "You have a new message.", type: "chat", href: "/chat",
  }).catch(() => {});
  return res.json(populated);
};

module.exports = { getThreads, getMessages, sendMessage };
