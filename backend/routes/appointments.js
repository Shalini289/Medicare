const express = require("express");
const router = express.Router();

const {
  bookAppointment,
  getMyAppointments,
  checkVideoCallAccess,
  getDoctorDateAvailability,
  cancelAppointment
} = require("../controllers/appointmentController");

const { protect } = require("../middleware/authMiddleware");

const optionalProtect = (req, res, next) => {
  if (!req.headers.authorization?.startsWith("Bearer ")) return next();
  return protect(req, res, next);
};

router.post("/", optionalProtect, bookAppointment);
router.get("/video-access", protect, checkVideoCallAccess);
router.get("/my", protect, getMyAppointments);
router.get("/availability/:doctorId/:date", getDoctorDateAvailability);
router.put("/cancel/:id", protect, cancelAppointment);

module.exports = router;
