const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Appointment = require("../models/Appointment");
const Medicine = require("../models/Medicine");
const Order = require("../models/Order");
const Hospital = require("../models/Hospital");
const HospitalReview = require("../models/HospitalReview");
const Staff = require("../models/Staff");
const Invoice = require("../models/Invoice");
const InsuranceClaim = require("../models/InsuranceClaim");
const Ambulance = require("../models/Ambulance");
const Department = require("../models/Department");
const BloodDonor = require("../models/BloodDonor");
const CarePlan = require("../models/CarePlan");
const Chat = require("../models/Chat");
const DoctorNote = require("../models/DoctorNote");
const LabBooking = require("../models/LabBooking");
const LabTest = require("../models/LabTest");
const MedicalProfile = require("../models/MedicalProfile");
const MedicineLog = require("../models/MedicineLog");
const Notification = require("../models/Notification");
const Prescription = require("../models/Prescription");
const Review = require("../models/Review");
const Vaccination = require("../models/Vaccination");
const Vital = require("../models/Vital");
const { normalizePhone, validatePhone } = require("../utils/phoneValidation");

const makeCode = (prefix) =>
  `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

const countByStatus = async (Model, statuses = []) => {
  const counts = await Model.aggregate([
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);

  return statuses.reduce((acc, status) => {
    acc[status] = counts.find((item) => item._id === status)?.count || 0;
    return acc;
  }, {});
};

const parseItems = (items = []) => {
  if (Array.isArray(items)) {
    return items
      .map((item) => ({
        name: item.name?.trim() || "",
        amount: Number(item.amount || 0),
      }))
      .filter((item) => item.name || item.amount);
  }

  return String(items || "")
    .split(",")
    .map((name) => ({ name: name.trim(), amount: 0 }))
    .filter((item) => item.name);
};

const bedTypes = ["ICU", "oxygen", "general"];

const validateBedCounts = (beds = {}, occupiedBeds = {}) => {
  for (const type of bedTypes) {
    const total = Number(beds[type] || 0);
    const occupied = Number(occupiedBeds[type] || 0);

    if (total < 0 || occupied < 0) {
      return `${type} beds cannot be negative`;
    }

    if (occupied > total) {
      return `${type} occupied beds cannot be greater than total beds`;
    }
  }

  return "";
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
      totalDoctors,
      totalAppointments,
      totalOrders,
      totalStaff,
      totalInvoices,
      openClaims,
      ambulancesAvailable,
      totalDepartments,
      lowStockMedicines,
      hospitals,
      recentAppointments,
      recentOrders,
      recentInvoices,
      recentClaims,
      lowStockItems,
      appointmentStatus,
      orderStatus,
      invoiceStatus,
      claimStatus,
    ] = await Promise.all([
      User.countDocuments(),
      Doctor.countDocuments(),
      Appointment.countDocuments(),
      Order.countDocuments(),
      Staff.countDocuments(),
      Invoice.countDocuments(),
      InsuranceClaim.countDocuments({ status: { $in: ["submitted", "under-review"] } }),
      Ambulance.countDocuments({ status: "available" }),
      Department.countDocuments(),
      Medicine.countDocuments({ $expr: { $lte: ["$stock", "$reorderLevel"] } }),
      Hospital.find(),
      Appointment.find()
        .populate("user", "name email")
        .populate("doctor", "name specialization")
        .sort({ createdAt: -1 })
        .limit(5),
      Order.find()
        .populate("user", "name email")
        .populate("items.medicine", "name price")
        .sort({ createdAt: -1 })
        .limit(5),
      Invoice.find().sort({ createdAt: -1 }).limit(5),
      InsuranceClaim.find().sort({ createdAt: -1 }).limit(5),
      Medicine.find({ $expr: { $lte: ["$stock", "$reorderLevel"] } })
        .sort({ stock: 1, name: 1 })
        .limit(6),
      countByStatus(Appointment, ["booked", "completed", "cancelled"]),
      countByStatus(Order, ["pending", "paid", "delivered"]),
      countByStatus(Invoice, ["draft", "unpaid", "paid", "overdue"]),
      countByStatus(InsuranceClaim, ["submitted", "under-review", "approved", "rejected", "paid"]),
    ]);

    const revenueAgg = await Order.aggregate([
      { $group: { _id: null, revenue: { $sum: "$total" } } },
    ]);

    const invoiceAgg = await Invoice.aggregate([
      { $group: { _id: null, revenue: { $sum: "$amount" } } },
    ]);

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
      revenue: revenueAgg[0]?.revenue || 0,
      totalStaff,
      totalInvoices,
      invoiceRevenue: invoiceAgg[0]?.revenue || 0,
      openClaims,
      ambulancesAvailable,
      totalDepartments,
      lowStockMedicines,
      totalBeds,
      occupiedBeds,
      availableBeds: Math.max(totalBeds - occupiedBeds, 0),
      revenueBreakdown: {
        pharmacy: revenueAgg[0]?.revenue || 0,
        invoices: invoiceAgg[0]?.revenue || 0,
        total: (revenueAgg[0]?.revenue || 0) + (invoiceAgg[0]?.revenue || 0),
      },
      statusBreakdowns: {
        appointments: appointmentStatus,
        orders: orderStatus,
        invoices: invoiceStatus,
        claims: claimStatus,
      },
      hospitalBedSummary,
      lowStockItems,
      recentAppointments,
      recentOrders,
      recentInvoices,
      recentClaims,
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
  const { name, email, password, role } = req.body;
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
  if (!password || password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return res.status(400).json({ msg: "Password must be 8+ characters and include uppercase, lowercase, and a number" });
  }
  if (!allowedRoles.includes(role)) {
    return res.status(400).json({ msg: "Select admin, doctor, pathology, pharmacy, or hospital" });
  }
  if (role === "doctor" && !req.body.specialization?.trim()) {
    return res.status(400).json({ msg: "Specialization is required for doctor accounts" });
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

  const user = await User.create({ name: cleanName, email: cleanEmail, password, phone, role });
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
  return res.status(201).json({ user: { _id: user._id, name: user.name, email: user.email, role: user.role }, msg: "Account created" });
};

const getAdminRecords = async (req, res) => {
  const [
    labTests,
    labBookings,
    bloodDonors,
    prescriptions,
    reviews,
    hospitalReviews,
    notifications,
    medicalProfiles,
    vitals,
    vaccinations,
    carePlans,
    medicineLogs,
    chats,
    doctorNotes,
  ] = await Promise.all([
    LabTest.find().sort({ name: 1 }),
    LabBooking.find()
      .populate("user", "name email role")
      .populate("tests.test", "name price category reportTime")
      .sort({ createdAt: -1 }),
    BloodDonor.find().populate("user", "name email phone").sort({ updatedAt: -1 }),
    Prescription.find().populate("user doctor issuedBy", "name email specialization role").sort({ createdAt: -1 }),
    Review.find().populate("user doctor", "name email specialization").sort({ createdAt: -1 }),
    HospitalReview.find().populate("user hospital", "name email city").sort({ createdAt: -1 }),
    Notification.find().populate("user", "name email").sort({ createdAt: -1 }),
    MedicalProfile.find().populate("user", "name email phone").sort({ updatedAt: -1 }),
    Vital.find().populate("user", "name email").sort({ recordedAt: -1 }),
    Vaccination.find().populate("user", "name email").sort({ dueDate: 1, createdAt: -1 }),
    CarePlan.find().populate("user", "name email").sort({ createdAt: -1 }),
    MedicineLog.find().populate("user", "name email").sort({ time: 1, createdAt: -1 }),
    Chat.find().populate("sender receiver doctor", "name email specialization").sort({ createdAt: -1 }),
    DoctorNote.find().populate("doctor patient", "name email specialization").sort({ createdAt: -1 }),
  ]);

  res.json({
    labTests,
    labBookings,
    bloodDonors,
    prescriptions,
    reviews,
    hospitalReviews,
    notifications,
    medicalProfiles,
    vitals,
    vaccinations,
    carePlans,
    medicineLogs,
    chats,
    doctorNotes,
  });
};

const deleteUser = async (req, res) => {
  await User.findByIdAndDelete(req.params.id);
  res.json({ success: true, msg: "User deleted" });
};

const getDoctorsAdmin = async (req, res) => {
  const doctors = await Doctor.find();
  res.json(doctors);
};

const addDoctor = async (req, res) => {
  const doctor = await Doctor.create(req.body);
  res.json(doctor);
};

const updateDoctor = async (req, res) => {
  const doctor = await Doctor.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!doctor) return res.status(404).json({ msg: "Doctor not found" });
  res.json(doctor);
};

const deleteDoctor = async (req, res) => {
  await Doctor.findByIdAndDelete(req.params.id);
  res.json({ success: true, msg: "Doctor deleted" });
};

const getAppointmentsAdmin = async (req, res) => {
  const appointments = await Appointment.find().populate("user doctor");
  res.json(appointments);
};

const updateAppointmentStatus = async (req, res) => {
  const appt = await Appointment.findById(req.params.id);
  if (!appt) return res.status(404).json({ msg: "Appointment not found" });
  appt.status = req.body.status;
  await appt.save();
  req.app.get("io")?.emit("appointmentQueueUpdated", {
    doctor: appt.doctor?.toString(),
    date: appt.date,
  });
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
  const orders = await Order.find().populate("user items.medicine");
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

const addHospital = async (req, res) => {
  const payload = { ...req.body };
  const phoneError = validatePayloadPhone(payload, "phone", "Phone") ||
    validatePayloadPhone(payload, "emergencyPhone", "Emergency phone");
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const validationError = validateBedCounts(payload.beds, payload.occupiedBeds);
  if (validationError) return res.status(400).json({ msg: validationError });

  const hospital = await Hospital.create(payload);
  res.json(hospital);
};

const updateHospitalBeds = async (req, res) => {
  const payload = { ...req.body };
  const phoneError = validatePayloadPhone(payload, "phone", "Phone") ||
    validatePayloadPhone(payload, "emergencyPhone", "Emergency phone");
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const validationError = validateBedCounts(payload.beds, payload.occupiedBeds);
  if (validationError) return res.status(400).json({ msg: validationError });

  const hospital = await Hospital.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  if (!hospital) return res.status(404).json({ msg: "Hospital not found" });
  req.app.get("io").emit("bedUpdate", hospital);
  res.json(hospital);
};

const getStaffAdmin = async (req, res) => {
  const staff = await Staff.find().sort({ department: 1, name: 1 });
  res.json(staff);
};

const addStaff = async (req, res) => {
  const payload = { ...req.body };
  const phoneError = validatePayloadPhone(payload, "phone", "Staff phone");
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const staff = await Staff.create(payload);
  res.json(staff);
};

const updateStaff = async (req, res) => {
  const payload = { ...req.body };
  const phoneError = validatePayloadPhone(payload, "phone", "Staff phone");
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const staff = await Staff.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  if (!staff) return res.status(404).json({ msg: "Staff member not found" });
  res.json(staff);
};

const deleteStaff = async (req, res) => {
  await Staff.findByIdAndDelete(req.params.id);
  res.json({ success: true, msg: "Staff member deleted" });
};

const getInvoicesAdmin = async (req, res) => {
  const invoices = await Invoice.find().sort({ createdAt: -1 });
  res.json(invoices);
};

const addInvoice = async (req, res) => {
  const items = parseItems(req.body.items);
  const invoice = await Invoice.create({
    ...req.body,
    invoiceNumber: makeCode("INV"),
    items,
    amount: Number(req.body.amount || items.reduce((sum, item) => sum + item.amount, 0)),
  });
  res.json(invoice);
};

const updateInvoice = async (req, res) => {
  const payload = { ...req.body };
  if (req.body.items) payload.items = parseItems(req.body.items);
  if (req.body.amount !== undefined) payload.amount = Number(req.body.amount || 0);

  const invoice = await Invoice.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  if (!invoice) return res.status(404).json({ msg: "Invoice not found" });
  res.json(invoice);
};

const deleteInvoice = async (req, res) => {
  await Invoice.findByIdAndDelete(req.params.id);
  res.json({ success: true, msg: "Invoice deleted" });
};

const getInsuranceClaimsAdmin = async (req, res) => {
  const claims = await InsuranceClaim.find().sort({ createdAt: -1 });
  res.json(claims);
};

const addInsuranceClaim = async (req, res) => {
  const claim = await InsuranceClaim.create({
    ...req.body,
    claimNumber: makeCode("CLM"),
    amount: Number(req.body.amount || 0),
  });
  res.json(claim);
};

const updateInsuranceClaim = async (req, res) => {
  const claim = await InsuranceClaim.findByIdAndUpdate(
    req.params.id,
    { ...req.body, amount: Number(req.body.amount || 0) },
    { new: true, runValidators: true }
  );
  if (!claim) return res.status(404).json({ msg: "Claim not found" });
  res.json(claim);
};

const deleteInsuranceClaim = async (req, res) => {
  await InsuranceClaim.findByIdAndDelete(req.params.id);
  res.json({ success: true, msg: "Claim deleted" });
};

const getAmbulancesAdmin = async (req, res) => {
  const ambulances = await Ambulance.find().sort({ status: 1, vehicleNumber: 1 });
  res.json(ambulances);
};

const addAmbulance = async (req, res) => {
  const payload = { ...req.body };
  const phoneError = validatePayloadPhone(payload, "driverPhone", "Driver phone");
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const ambulance = await Ambulance.create(payload);
  res.json(ambulance);
};

const updateAmbulance = async (req, res) => {
  const payload = { ...req.body };
  const phoneError = validatePayloadPhone(payload, "driverPhone", "Driver phone");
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

const getDepartmentsAdmin = async (req, res) => {
  const departments = await Department.find().sort({ name: 1 });
  res.json(departments);
};

const addDepartment = async (req, res) => {
  const payload = { ...req.body, beds: Number(req.body.beds || 0) };
  const phoneError = validatePayloadPhone(payload, "phone", "Department phone");
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const department = await Department.create(payload);
  res.json(department);
};

const updateDepartment = async (req, res) => {
  const payload = { ...req.body, beds: Number(req.body.beds || 0) };
  const phoneError = validatePayloadPhone(payload, "phone", "Department phone");
  if (phoneError) return res.status(400).json({ msg: phoneError });

  const department = await Department.findByIdAndUpdate(
    req.params.id,
    payload,
    { new: true, runValidators: true }
  );
  if (!department) return res.status(404).json({ msg: "Department not found" });
  res.json(department);
};

const deleteDepartment = async (req, res) => {
  await Department.findByIdAndDelete(req.params.id);
  res.json({ success: true, msg: "Department deleted" });
};

module.exports = {
  getDashboardStats,
  getUsers,
  createProviderAccount,
  getAdminRecords,
  deleteUser,
  getDoctorsAdmin,
  addDoctor,
  updateDoctor,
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
  addHospital,
  updateHospitalBeds,
  getStaffAdmin,
  addStaff,
  updateStaff,
  deleteStaff,
  getInvoicesAdmin,
  addInvoice,
  updateInvoice,
  deleteInvoice,
  getInsuranceClaimsAdmin,
  addInsuranceClaim,
  updateInsuranceClaim,
  deleteInsuranceClaim,
  getAmbulancesAdmin,
  addAmbulance,
  updateAmbulance,
  deleteAmbulance,
  getDepartmentsAdmin,
  addDepartment,
  updateDepartment,
  deleteDepartment,
};
