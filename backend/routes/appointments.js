const express = require("express");
const router = express.Router();

const {
  bookAppointment,
  getAppointmentQueue,
  getMyAppointmentQueues,
  getMyAppointments,
  checkVideoCallAccess,
  getSlots,
  cancelAppointment
} = require("../controllers/appointmentController");

const { protect } = require("../middleware/authMiddleware");

const optionalProtect = (req, res, next) => {
  if (!req.headers.authorization?.startsWith("Bearer ")) return next();
  return protect(req, res, next);
};

router.post("/", optionalProtect, bookAppointment);
router.get("/queue", protect, getAppointmentQueue);
router.get("/queue/my", protect, getMyAppointmentQueues);
router.get("/video-access", protect, checkVideoCallAccess);
router.get("/my", protect, getMyAppointments);
router.get("/slots/:doctorId/:date", getSlots);
router.put("/cancel/:id", protect, cancelAppointment);

module.exports = router;
