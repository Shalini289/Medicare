const express = require("express");
const router = express.Router();

const {
  addAmbulance,
  addDoctor,
  addHospital,
  addMedicine,
  addStaff,
  createProviderAccount,
  deleteAmbulance,
  deleteDoctor,
  deleteMedicine,
  deleteStaff,
  deleteUser,
  getAmbulancesAdmin,
  getAppointmentsAdmin,
  getDashboardStats,
  getDoctorsAdmin,
  getHospitalsAdmin,
  getMedicinesAdmin,
  getOrdersAdmin,
  getStaffAdmin,
  getUsers,
  updateAmbulance,
  updateAppointmentStatus,
  updateDoctor,
  updateHospitalBeds,
  updateMedicine,
  updateOrderStatus,
  updateStaff,
  updateUser,
} = require("../controllers/adminController");

const { protect, admin } = require("../middleware/authMiddleware");

router.use(protect, admin);

router.get("/stats", getDashboardStats);

router.get("/users", getUsers);
router.post("/providers", createProviderAccount);
router.put("/users/:id", updateUser);
router.delete("/users/:id", deleteUser);

router.get("/doctors", getDoctorsAdmin);
router.post("/doctors", addDoctor);
router.put("/doctors/:id", updateDoctor);
router.delete("/doctors/:id", deleteDoctor);

router.get("/appointments", getAppointmentsAdmin);
router.put("/appointments/:id", updateAppointmentStatus);

router.get("/medicines", getMedicinesAdmin);
router.post("/medicines", addMedicine);
router.put("/medicines/:id", updateMedicine);
router.delete("/medicines/:id", deleteMedicine);

router.get("/orders", getOrdersAdmin);
router.put("/orders/:id", updateOrderStatus);

router.get("/hospitals", getHospitalsAdmin);
router.post("/hospitals", addHospital);
router.put("/hospitals/:id", updateHospitalBeds);

router.get("/staff", getStaffAdmin);
router.post("/staff", addStaff);
router.put("/staff/:id", updateStaff);
router.delete("/staff/:id", deleteStaff);

router.get("/ambulances", getAmbulancesAdmin);
router.post("/ambulances", addAmbulance);
router.put("/ambulances/:id", updateAmbulance);
router.delete("/ambulances/:id", deleteAmbulance);


module.exports = router;
