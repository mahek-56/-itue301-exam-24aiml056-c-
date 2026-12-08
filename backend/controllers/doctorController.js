const mongoose = require("mongoose");
const Doctor = require("../models/Doctor");
const Appointment = require("../models/Appointment");
const { cache, CACHE_KEYS } = require("../services/cacheService");
const {
  ALLOWED_TIME_SLOTS,
  ACTIVE_APPOINTMENT_STATUSES
} = require("../utils/constants");
const { parseNormalizedUTCDate } = require("../utils/dateUtils");

/**
 * GET /api/v1/doctors
 * Public endpoint returning all clinic doctors, cached in memory for 60s.
 */
const getAllDoctors = async (_req, res, next) => {
  try {
    const cachedDoctors = cache.get(CACHE_KEYS.DOCTORS_ALL);

    if (cachedDoctors) {
      res.set("X-Cache", "HIT");
      return res.status(200).json({
        success: true,
        count: cachedDoctors.length,
        data: cachedDoctors
      });
    }

    const doctors = await Doctor.find().sort({ name: 1 }).lean();
    cache.set(CACHE_KEYS.DOCTORS_ALL, doctors);
    res.set("X-Cache", "MISS");

    return res.status(200).json({
      success: true,
      count: doctors.length,
      data: doctors
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/doctors/me
 * Returns the Doctor profile associated with the logged-in doctor user.
 */
const getMyDoctorProfile = async (req, res, next) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user.id }).lean();
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "No doctor profile is linked to your account."
      });
    }

    return res.status(200).json({
      success: true,
      data: doctor
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/doctors/:id/slots?date=YYYY-MM-DD
 * Read-only slot availability check without exposing any patient details.
 */
const getDoctorSlots = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { date } = req.query;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor identifier."
      });
    }

    const normalizedDate = parseNormalizedUTCDate(date);
    if (!normalizedDate) {
      return res.status(400).json({
        success: false,
        message: "Query parameter 'date' (YYYY-MM-DD) is required and must be valid."
      });
    }

    const doctor = await Doctor.findById(id).lean();
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found."
      });
    }

    const activeAppointments = await Appointment.find({
      doctorId: id,
      date: normalizedDate,
      status: { $in: ACTIVE_APPOINTMENT_STATUSES }
    })
      .select("timeSlot -_id")
      .lean();

    const bookedSlots = activeAppointments.map((item) => item.timeSlot);

    return res.status(200).json({
      success: true,
      data: {
        doctorId: id,
        date: normalizedDate.toISOString().slice(0, 10),
        isAvailable: doctor.isAvailable,
        allSlots: ALLOWED_TIME_SLOTS,
        bookedSlots
      }
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/doctors/:id
 * Doctor-only endpoint to update own availability and invalidate doctor cache.
 */
const updateDoctorAvailability = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isAvailable } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor identifier."
      });
    }

    if (typeof isAvailable !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "'isAvailable' must be a boolean value."
      });
    }

    const doctor = await Doctor.findById(id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found."
      });
    }

    if (!doctor.userId || doctor.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You can only update your own availability profile."
      });
    }

    doctor.isAvailable = isAvailable;
    await doctor.save();

    cache.del(CACHE_KEYS.DOCTORS_ALL);

    return res.status(200).json({
      success: true,
      message: `Availability updated to ${isAvailable ? "Available" : "Unavailable"}.`,
      data: doctor
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAllDoctors,
  getMyDoctorProfile,
  getDoctorSlots,
  updateDoctorAvailability
};
