const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  guest: { name: String, email: String, phone: String },
  diseaseSummary: { type: String, default: "", trim: true },
  approvalStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "approved" },
  date: { type: String, required: true },
  time: { type: String, default: undefined },
  status: {
    type: String,
    enum: ["booked", "cancelled", "completed"],
    default: "booked",
  },
}, { timestamps: true });

appointmentSchema.index(
  { doctor: 1, date: 1, time: 1, status: 1 },
  {
    unique: true,
    name: "confirmed_appointment_slot_unique",
    partialFilterExpression: {
      time: { $type: "string" },
      status: "booked",
      approvalStatus: "approved",
    },
  }
);

module.exports =
  mongoose.models.Appointment ||
  mongoose.model("Appointment", appointmentSchema);
