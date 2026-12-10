const express = require("express");
const router = express.Router();

const {
  getDoctors,
  getDoctorById,
  getMyDoctorProfile,
} = require("../controllers/doctorController");

const { protect } = require("../middleware/authMiddleware");

router.get("/", getDoctors);
router.get("/me/profile", protect, getMyDoctorProfile);
router.get("/:id", getDoctorById);

module.exports = router;
