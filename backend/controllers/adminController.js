const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Appointment = require("../models/Appointment");
const Medicine = require("../models/Medicine");
const Order = require("../models/Order");
const Hospital = require("../models/Hospital");
const Ambulance = require("../models/Ambulance");
const sendEmail = require("../utils/sendEmail");
const { normalizePhone, validatePhone } = require("../utils/phoneValidation");
const validatePassword = require("../utils/passwordValidation");
const doctorSpecializations = require("../utils/doctorSpecializations");

const countByStatus = async (Model, statuses = []) => {
  const counts = await Model.aggregate([
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);

  return statuses.reduce((acc, status) => {
    acc[status] = counts.find((item) => item._id === status)?.count || 0;
    return acc;
  }, {});
};

const validatePayloadPhone = (payload, field, label, required = false) => {
  const phone = normalizePhone(payload[field]);
  const phoneError = validatePhone(phone, label, { required });
  if (phoneError) return phoneError;
  payload[field] = phone;
  return "";
};

const getDashboardStats = async (req, res) => {
  try {
    const [
      totalUsers,
      doctorProfiles,
      doctorUsers,
      totalAppointments,
      totalOrders,
      ambulancesAvailable,
      lowStockMedicines,
      hospitals,
      recentAppointments,
      recentOrders,
      lowStockItems,
      appointmentStatus,
      orderStatus,
    ] = await Promise.all([
      User.countDocuments(),
      Doctor.countDocuments(),
      User.countDocuments({ role: "doctor" }),
      Appointment.countDocuments(),
      Order.countDocuments(),
      Ambulance.countDocuments({ status: "available" }),
      Medicine.countDocuments({ $expr: { $lte: ["$stock", "$reorderLevel"] } }),
      Hospital.find(),
      Appointment.find()
        .populate("user", "name email")
        .populate("patient", "name email")
        .populate("doctor", "name specialization")
        .sort({ createdAt: -1 })
        .limit(5),
      Order.find()
        .populate("user", "name email")
        .populate("items.medicine", "name price")
        .sort({ createdAt: -1 })
        .limit(5),
      Medicine.find({ $expr: { $lte: ["$stock", "$reorderLevel"] } })
        .sort({ stock: 1, name: 1 })
        .limit(6),
      countByStatus(Appointment, ["booked", "completed", "cancelled"]),
      countByStatus(Order, ["pending", "paid", "delivered"]),
    ]);

    const totalDoctors = doctorProfiles + doctorUsers;

    const totalBeds = hospitals.reduce((sum, hospital) =>
      sum + Number(hospital.beds?.ICU || 0) + Number(hospital.beds?.oxygen || 0) + Number(hospital.beds?.general || 0), 0);

    const occupiedBeds = hospitals.reduce((sum, hospital) =>
      sum + Number(hospital.occupiedBeds?.ICU || 0) + Number(hospital.occupiedBeds?.oxygen || 0) + Number(hospital.occupiedBeds?.general || 0), 0);

    const hospitalBedSummary = hospitals.map((hospital) => {
      const total = Number(hospital.beds?.ICU || 0) + Number(hospital.beds?.oxygen || 0) + Number(hospital.beds?.general || 0);
      const occupied = Number(hospital.occupiedBeds?.ICU || 0) + Number(hospital.occupiedBeds?.oxygen || 0) + Number(hospital.occupiedBeds?.general || 0);

      return {
        _id: hospital._id,
        name: hospital.name,
        city: hospital.city,
        total,
        occupied,
        available: Math.max(total - occupied, 0),
      };
    });

    res.json({
      totalUsers,
      totalDoctors,
      totalAppointments,
      totalOrders,
      ambulancesAvailable,
      lowStockMedicines,
      totalBeds,
      occupiedBeds,
      availableBeds: Math.max(totalBeds - occupiedBeds, 0),
      statusBreakdowns: {
        appointments: appointmentStatus,
        orders: orderStatus,
      },
      hospitalBedSummary,
      lowStockItems,
      recentAppointments,
      recentOrders,
    });
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
};

const getUsers = async (req, res) => {
  const users = await User.find().select("-password").sort({ createdAt: -1 });
  res.json(users);
};

const createProviderAccount = async (req, res) => {
  const { name, email, role, password } = req.body;
  const cleanName = name?.trim();
  const cleanEmail = email?.trim().toLowerCase();
  const allowedRoles = ["admin", "doctor", "pathology", "pharmacy", "hospital"];
  const gmailWithDigitsPattern = /^[^\s@]*\d[^\s@]*@gmail\.com$/i;

  if (!cleanName || cleanName.length < 2 || !/^[a-zA-Z\s.'-]+$/.test(cleanName)) {
    return res.status(400).json({ msg: "Enter a valid full name" });
  }
  if (!gmailWithDigitsPattern.test(cleanEmail || "")) {
    return res.status(400).json({ msg: "Enter a Gmail address with at least one digit before @gmail.com (for example, user23424@gmail.com)" });
  }
  if (!allowedRoles.includes(role)) {
    return res.status(400).json({ msg: "Select admin, doctor, pathology, pharmacy, or hospital" });
  }
  const passwordError = validatePassword(password);
  if (passwordError) return res.status(400).json({ msg: passwordError });
  if (role === "doctor" && !doctorSpecializations.includes(req.body.specialization)) {
    return res.status(400).json({ msg: "Choose a valid doctor specialization" });
  }
  if (role === "hospital" && (!req.body.hospitalName?.trim() || !req.body.city?.trim())) {
    return res.status(400).json({ msg: "Hospital name and city are required" });
  }
  if (await User.exists({ email: cleanEmail })) {
    return res.status(409).json({ msg: "An account with this email already exists" });
  }

  const phone = normalizePhone(req.body.phone);
  const emergencyPhone = normalizePhone(req.body.emergencyPhone);
  const phoneError = validatePhone(phone, "Phone", { required: false }) || validatePhone(emergencyPhone, "Emergency phone", { required: false });
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const user = new User({ name: cleanName, email: cleanEmail, phone, role, password, isActive: true });
  await user.save();
  if (role === "doctor") {
    await Doctor.create({
      user: user._id, name: cleanName, specialization: req.body.specialization.trim(),
      hospital: req.body.hospital?.trim() || "MediCare Online Clinic", city: req.body.city?.trim() || "",
      address: req.body.address?.trim() || "", about: req.body.about?.trim() || `${cleanName} is available for patient chat, video calls, appointments, and digital prescriptions.`,
      experience: Number(req.body.experience) || 0, fees: Number(req.body.fees) || 0,
      image: req.body.image || "/doctor-hero.png", rating: 0, availability: "Online consultation", availableToday: true,
      availabilitySchedule: ["Monday", "Wednesday", "Friday"].map((day) => ({ day, startTime: "09:00", endTime: "17:00", mode: "video" })),
    });
  }
  if (role === "hospital") {
    await Hospital.create({
      user: user._id, name: req.body.hospitalName.trim(), city: req.body.city.trim(), address: req.body.address?.trim() || "",
      phone, emergencyPhone,
      beds: { ICU: Number(req.body.ICU) || 0, oxygen: Number(req.body.oxygen) || 0, general: Number(req.body.general) || 0 },
      occupiedBeds: { ICU: 0, oxygen: 0, general: 0 },
    });
  }

  const sent = await sendEmail(
    cleanEmail,
    "Your MediCare account is ready",
    `An administrator created a MediCare account for you. Sign in with this email address and password:\n\nEmail: ${cleanEmail}\nPassword: ${password}\n\nFor your security, please change your password after you log in.`
  );

  if (!sent) {
    await Promise.all([
      User.deleteOne({ _id: user._id }),
      role === "doctor" ? Doctor.deleteOne({ user: user._id }) : Promise.resolve(),
      role === "hospital" ? Hospital.deleteOne({ user: user._id }) : Promise.resolve(),
    ]);
    return res.status(503).json({ msg: "The account email could not be sent. No account was created; check email configuration and try again." });
  }

  return res.status(201).json({ user: { _id: user._id, name: user.name, email: user.email, role: user.role }, msg: `Account created and login password emailed to ${cleanEmail}` });
};

const deleteUser = async (req, res) => {
  await User.findByIdAndDelete(req.params.id);
  res.json({ success: true, msg: "User deleted" });
};

const updateUser = async (req, res) => {
  const name = req.body.name?.trim();
  const email = req.body.email?.trim().toLowerCase();
  const phone = normalizePhone(req.body.phone);

  if (!name || name.length < 2 || !/^[a-zA-Z\s.'-]+$/.test(name)) {
    return res.status(400).json({ msg: "Enter a valid full name" });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ msg: "Enter a valid email address" });
  }

  const phoneError = validatePhone(phone, "Phone", { required: false });
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const existingEmail = await User.exists({ email, _id: { $ne: req.params.id } });
  if (existingEmail) return res.status(409).json({ msg: "An account with this email already exists" });

  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ msg: "User not found" });

  user.name = name;
  user.email = email;
  user.phone = phone;
  await user.save();

  res.json({ user: { _id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role } });
};

const getDoctorsAdmin = async (req, res) => {
  const doctors = await Doctor.find();
  res.json(doctors);
};

const deleteDoctor = async (req, res) => {
  await Doctor.findByIdAndDelete(req.params.id);
  res.json({ success: true, msg: "Doctor deleted" });
};

const getAppointmentsAdmin = async (req, res) => {
  const appointments = await Appointment.find()
    .populate("user", "name email")
    .populate("patient", "name email")
    .populate("doctor", "name specialization");
  res.json(appointments);
};

const updateAppointmentStatus = async (req, res) => {
  const appt = await Appointment.findById(req.params.id);
  if (!appt) return res.status(404).json({ msg: "Appointment not found" });
  appt.status = req.body.status;
  await appt.save();
  res.json(appt);
};

const getMedicinesAdmin = async (req, res) => {
  const meds = await Medicine.find().sort({ stock: 1, name: 1 });
  res.json(meds);
};

const addMedicine = async (req, res) => {
  const med = await Medicine.create({
    ...req.body,
    price: Number(req.body.price || 0),
    stock: Number(req.body.stock || 0),
    reorderLevel: Number(req.body.reorderLevel || 10),
  });
  res.json(med);
};

const updateMedicine = async (req, res) => {
  const med = await Medicine.findByIdAndUpdate(
    req.params.id,
    {
      ...req.body,
      price: Number(req.body.price || 0),
      stock: Number(req.body.stock || 0),
      reorderLevel: Number(req.body.reorderLevel || 10),
    },
    { new: true, runValidators: true }
  );
  if (!med) return res.status(404).json({ msg: "Medicine not found" });
  res.json(med);
};

const deleteMedicine = async (req, res) => {
  await Medicine.findByIdAndDelete(req.params.id);
  res.json({ success: true, msg: "Medicine deleted" });
};

const getOrdersAdmin = async (req, res) => {
  const orders = await Order.find()
    .populate("user", "name email phone")
    .populate("items.medicine", "name price");
  res.json(orders);
};

const updateOrderStatus = async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ msg: "Order not found" });
  order.status = req.body.status;
  await order.save();
  res.json(order);
};

const getHospitalsAdmin = async (req, res) => {
  const hospitals = await Hospital.find();
  res.json(hospitals);
};

const getAmbulancesAdmin = async (req, res) => {
  const ambulances = await Ambulance.find().sort({ status: 1, vehicleNumber: 1 });
  res.json(ambulances);
};

const addAmbulance = async (req, res) => {
  const payload = { ...req.body };
  if (!payload.vehicleNumber?.trim() || !payload.driverName?.trim()) {
    return res.status(400).json({ msg: "Vehicle number and driver name are required" });
  }
  const phoneError = validatePayloadPhone(payload, "driverPhone", "Driver phone", true);
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const ambulance = await Ambulance.create(payload);
  res.json(ambulance);
};

const updateAmbulance = async (req, res) => {
  const payload = { ...req.body };
  if (!payload.vehicleNumber?.trim() || !payload.driverName?.trim()) {
    return res.status(400).json({ msg: "Vehicle number and driver name are required" });
  }
  const phoneError = validatePayloadPhone(payload, "driverPhone", "Driver phone", true);
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const ambulance = await Ambulance.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  if (!ambulance) return res.status(404).json({ msg: "Ambulance not found" });
  req.app.get("io").emit("ambulanceUpdate", ambulance);
  res.json(ambulance);
};

const deleteAmbulance = async (req, res) => {
  await Ambulance.findByIdAndDelete(req.params.id);
  res.json({ success: true, msg: "Ambulance deleted" });
};

module.exports = {
  getDashboardStats,
  getUsers,
  createProviderAccount,
  deleteUser,
  updateUser,
  getDoctorsAdmin,
  deleteDoctor,
  getAppointmentsAdmin,
  updateAppointmentStatus,
  getMedicinesAdmin,
  addMedicine,
  updateMedicine,
  deleteMedicine,
  getOrdersAdmin,
  updateOrderStatus,
  getHospitalsAdmin,
  getAmbulancesAdmin,
  addAmbulance,
  updateAmbulance,
  deleteAmbulance,
};
