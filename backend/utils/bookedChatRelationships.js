const Appointment = require("../models/Appointment");

const selectBookedChatRelationships = (appointments, scope) => {
  const pairs = new Map();
  for (const appointment of appointments) {
    const patient = appointment.user || appointment.patient;
    const doctor = appointment.doctor;
    if (!patient || !doctor) continue;
    if (scope.patient && String(patient) !== String(scope.patient)) continue;
    if (scope.doctor && String(doctor) !== String(scope.doctor)) continue;
    const approval = appointment.approvalStatus || "approved";
    const booked = appointment.status === "booked" && ["pending", "approved"].includes(approval);
    const completed = appointment.status === "completed" && approval === "approved";
    if (!booked && !completed) continue;
    pairs.set(`${doctor}:${patient}`, { doctor: String(doctor), patient: String(patient) });
  }
  return [...pairs.values()];
};

const getBookedChatRelationships = async (scope) => {
  if (!scope.patient && !scope.doctor) return [];
  const query = { status: { $in: ["booked", "completed"] } };
  if (scope.doctor) query.doctor = scope.doctor;
  if (scope.patient) query.$or = [{ user: scope.patient }, { patient: scope.patient }];
  const appointments = await Appointment.find(query)
    .select("doctor user patient status approvalStatus").lean();
  return selectBookedChatRelationships(appointments, scope);
};

module.exports = getBookedChatRelationships;
module.exports.selectBookedChatRelationships = selectBookedChatRelationships;
