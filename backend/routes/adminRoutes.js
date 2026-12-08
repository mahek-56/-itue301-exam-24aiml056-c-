const express = require("express");
const {
  getAdminDashboard,
  getAllAppointmentsAdmin,
  getAllDoctorsAdmin
} = require("../controllers/adminController");
const authGuard = require("../middleware/authGuard");
const authorize = require("../middleware/authorize");

const router = express.Router();

router.use(authGuard, authorize("admin"));

router.get("/dashboard", getAdminDashboard);
router.get("/appointments", getAllAppointmentsAdmin);
router.get("/doctors", getAllDoctorsAdmin);

module.exports = router;
