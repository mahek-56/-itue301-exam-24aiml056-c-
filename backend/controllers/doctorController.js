const mongoose = require("mongoose");
const Doctor = require("../models/Doctor");
const Appointment = require("../models/Appointment");
const { cache, CACHE_KEYS } = require("../services/cacheService");
const {
  ALLOWED_TIME_SLOTS,
  ACTIVE_APPOINTMENT_STATUSES
} = require("../utils/constants");
const {
  parseNormalizedUTCDate,
  isPastClinicDate,
  isPastOrCurrentClinicSlot
} = require("../utils/dateUtils");
const {
  generateSlotsFromSessions,
  groupSlotsIntoSessions,
  getDoctorPermittedSlots,
  formatConsultationHours
} = require("../utils/scheduleUtils");

/**
 * GET /api/v1/doctors
 * Public endpoint returning all clinic doctors and their consultation schedules,
 * cached in memory for 60s.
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
    const normalized = doctors.map((doc) => {
      const permittedSlots = getDoctorPermittedSlots(doc);
      const consultationHours =
        Array.isArray(doc.consultationHours) && doc.consultationHours.length > 0
          ? doc.consultationHours
          : groupSlotsIntoSessions(permittedSlots);
      return {
        ...doc,
        consultationHours,
        availableSlots: permittedSlots
      };
    });

    cache.set(CACHE_KEYS.DOCTORS_ALL, normalized);
    res.set("X-Cache", "MISS");

    return res.status(200).json({
      success: true,
      count: normalized.length,
      data: normalized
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

    const permittedSlots = getDoctorPermittedSlots(doctor);
    const consultationHours =
      Array.isArray(doctor.consultationHours) && doctor.consultationHours.length > 0
        ? doctor.consultationHours
        : groupSlotsIntoSessions(permittedSlots);

    return res.status(200).json({
      success: true,
      data: {
        ...doctor,
        consultationHours,
        availableSlots: permittedSlots
      }
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/doctors/:id/slots?date=YYYY-MM-DD
 * Read-only slot availability check using the selected doctor's MongoDB schedule,
 * availability flag, active bookings, and current IST time.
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

    const doctorSlots = getDoctorPermittedSlots(doctor);
    const consultationHours =
      Array.isArray(doctor.consultationHours) && doctor.consultationHours.length > 0
        ? doctor.consultationHours
        : groupSlotsIntoSessions(doctorSlots);

    const activeAppointments = await Appointment.find({
      doctorId: id,
      date: normalizedDate,
      status: { $in: ACTIVE_APPOINTMENT_STATUSES }
    })
      .select("timeSlot -_id")
      .lean();

    const bookedSlots = activeAppointments.map((item) => item.timeSlot);
    const bookedSet = new Set(bookedSlots);
    const now = new Date();
    const dateIsPast = isPastClinicDate(normalizedDate, now);

    const expiredSlots = [];
    const availableSlots = [];
    const slots = doctorSlots.map((slot) => {
      if (bookedSet.has(slot)) {
        return { timeSlot: slot, status: "booked" };
      }
      if (dateIsPast || isPastOrCurrentClinicSlot(normalizedDate, slot, now)) {
        expiredSlots.push(slot);
        return { timeSlot: slot, status: "expired" };
      }
      if (!doctor.isAvailable) {
        return { timeSlot: slot, status: "unavailable" };
      }
      availableSlots.push(slot);
      return { timeSlot: slot, status: "available" };
    });

    return res.status(200).json({
      success: true,
      data: {
        doctorId: id,
        doctorName: doctor.name,
        specialization: doctor.specialization,
        date: normalizedDate.toISOString().slice(0, 10),
        isAvailable: doctor.isAvailable,
        consultationHours,
        scheduleDisplay: formatConsultationHours(consultationHours, doctorSlots),
        allSlots: doctorSlots,
        bookedSlots,
        expiredSlots,
        availableSlots,
        slots
      }
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/doctors/:id
 * Doctor-only endpoint to update own availability or consultation schedule
 * and invalidate the doctor cache.
 */
const updateDoctorAvailability = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isAvailable, availableSlots, consultationHours } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor identifier."
      });
    }

    const hasAvailabilityField = isAvailable !== undefined;
    const hasSlotsField = availableSlots !== undefined;
    const hasHoursField = consultationHours !== undefined;

    if (!hasAvailabilityField && !hasSlotsField && !hasHoursField) {
      return res.status(400).json({
        success: false,
        message: "Provide 'isAvailable', 'consultationHours', or 'availableSlots' to update."
      });
    }

    if (hasAvailabilityField && typeof isAvailable !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "'isAvailable' must be a boolean value."
      });
    }

    let nextHours;
    let nextSlots;

    if (hasHoursField) {
      if (!Array.isArray(consultationHours) || consultationHours.length === 0) {
        return res.status(400).json({
          success: false,
          message: "'consultationHours' must be a non-empty array of { startTime, endTime }."
        });
      }
      nextSlots = generateSlotsFromSessions(consultationHours);
      if (nextSlots.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Provided consultationHours contain no valid clinic slots."
        });
      }
      nextHours = groupSlotsIntoSessions(nextSlots);
    } else if (hasSlotsField) {
      if (!Array.isArray(availableSlots) || availableSlots.length === 0) {
        return res.status(400).json({
          success: false,
          message: "'availableSlots' must be a non-empty array of permitted clinic slots."
        });
      }
      const uniqueInput = Array.from(new Set(availableSlots));
      const allValid = uniqueInput.every((s) => ALLOWED_TIME_SLOTS.includes(s));
      if (!allValid) {
        return res.status(400).json({
          success: false,
          message: `Time slots must be within permitted clinic hours: ${ALLOWED_TIME_SLOTS.join(", ")}.`
        });
      }
      nextSlots = ALLOWED_TIME_SLOTS.filter((s) => uniqueInput.includes(s));
      nextHours = groupSlotsIntoSessions(nextSlots);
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

    if (hasAvailabilityField) {
      doctor.isAvailable = isAvailable;
    }
    if (nextHours && nextSlots) {
      doctor.consultationHours = nextHours;
      doctor.availableSlots = nextSlots;
    }
    await doctor.save();

    cache.del(CACHE_KEYS.DOCTORS_ALL);

    return res.status(200).json({
      success: true,
      message:
        hasSlotsField || hasHoursField
          ? "Doctor consultation schedule updated successfully."
          : `Availability updated to ${doctor.isAvailable ? "Available" : "Unavailable"}.`,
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
