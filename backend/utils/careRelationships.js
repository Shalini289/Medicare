const Appointment = require("../models/Appointment");
const DoctorPatient = require("../models/DoctorPatient");

// Legacy links were also created for pending requests. Only explicitly
// registered links or confirmed appointments grant access.
const getCareRelationships = async (scope) => {
  const appointmentScope = {};
  const linkScope = {};
  if (scope.doctor) {
    appointmentScope.doctor = scope.doctor;
    linkScope.doctor = scope.doctor;
  }
  if (scope.patient) {
    appointmentScope.$or = [{ user: scope.patient }, { patient: scope.patient }];
    linkScope.patient = scope.patient;
  }
  if (!scope.doctor && !scope.patient) return [];

  const [appointments, links] = await Promise.all([
    Appointment.find(appointmentScope).select("doctor user patient status approvalStatus").lean(),
    DoctorPatient.find(linkScope).select("doctor patient source").lean(),
  ]);
  return selectCareRelationships(appointments, links);
};

const selectCareRelationships = (appointments, links) => {
  const pairs = new Map();
  const keyFor = (doctor, patient) => `${doctor}:${patient}`;
  for (const appointment of appointments) {
    const patient = appointment.user || appointment.patient;
    if (!appointment.doctor || !patient) continue;
    const key = keyFor(appointment.doctor, patient);
    const pair = pairs.get(key) || { doctor: String(appointment.doctor), patient: String(patient), allowed: false };
    if (appointment.approvalStatus === "approved" && ["booked", "completed"].includes(appointment.status)) {
      pair.allowed = true;
    }
    pairs.set(key, pair);
  }
  for (const link of links) {
    if (!link.doctor || !link.patient) continue;
    const key = keyFor(link.doctor, link.patient);
    if (link.source === "registered") {
      pairs.set(key, { doctor: String(link.doctor), patient: String(link.patient), allowed: true });
    }
  }
  return [...pairs.values()].filter((pair) => pair.allowed);
};

module.exports = getCareRelationships;
module.exports.selectCareRelationships = selectCareRelationships;
