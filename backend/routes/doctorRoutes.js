const express = require("express");
const {
  getAllDoctors,
  getMyDoctorProfile,
  getDoctorSlots,
  updateDoctorAvailability
} = require("../controllers/doctorController");
const authGuard = require("../middleware/authGuard");
const authorize = require("../middleware/authorize");

const router = express.Router();

router.get("/", getAllDoctors);
router.get("/me", authGuard, authorize("doctor"), getMyDoctorProfile);
router.get("/:id/slots", getDoctorSlots);
router.patch("/:id", authGuard, authorize("doctor"), updateDoctorAvailability);

module.exports = router;
