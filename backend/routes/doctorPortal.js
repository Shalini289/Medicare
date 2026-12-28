const express = require("express");
const {
  createDoctorNote,
  registerDoctorPatient,
  createPatientPrescription,
  getDiagnosisSuggestions,
  getDoctorDashboard,
  scheduleAppointment,
  updateAppointmentStatus,
  approveGuestAppointment,
  updateAvailability,
} = require("../controllers/doctorPortalController");
const { doctorOnly, protect } = require("../middleware/authMiddleware");
const { getPatientVitals } = require("../controllers/vitalController");

const router = express.Router();

router.use(protect, doctorOnly);

router.get("/dashboard", getDoctorDashboard);
router.get("/patients/:patientId/vitals", getPatientVitals);
router.post("/patients", registerDoctorPatient);
router.put("/availability", updateAvailability);
router.post("/appointments", scheduleAppointment);
router.put("/appointments/:id/status", updateAppointmentStatus);
router.post("/appointments/:id/approve", approveGuestAppointment);
router.post("/notes", createDoctorNote);
router.post("/prescriptions", createPatientPrescription);
router.post("/diagnosis-suggestions", getDiagnosisSuggestions);

module.exports = router;
