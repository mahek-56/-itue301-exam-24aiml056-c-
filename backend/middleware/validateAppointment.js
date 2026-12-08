const mongoose = require("mongoose");
const { ALLOWED_TIME_SLOTS, VISIT_TYPES } = require("../utils/constants");
const {
  parseNormalizedUTCDate,
  isPastClinicDate,
  isPastOrCurrentClinicSlot
} = require("../utils/dateUtils");

const validateAppointment = (req, res, next) => {
  const { doctorId, date, timeSlot, visitType } = req.body || {};

  if (!doctorId || !mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({
      success: false,
      message: "A valid doctorId is required."
    });
  }

  const normalizedDate = parseNormalizedUTCDate(date);
  if (!normalizedDate) {
    return res.status(400).json({
      success: false,
      message: "A valid appointment date (YYYY-MM-DD) is required."
    });
  }

  if (!timeSlot || !ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `Invalid time slot. Permitted slots are: ${ALLOWED_TIME_SLOTS.join(", ")}.`
    });
  }

  const now = new Date();
  if (
    isPastClinicDate(normalizedDate, now) ||
    isPastOrCurrentClinicSlot(normalizedDate, timeSlot, now)
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Cannot book an appointment for a past time slot. Please select a future time slot."
    });
  }

  const resolvedVisitType = visitType === undefined ? "in-person" : visitType;
  if (!VISIT_TYPES.includes(resolvedVisitType)) {
    return res.status(400).json({
      success: false,
      message: "Visit type must be either 'in-person' or 'video'."
    });
  }

  req.validatedBooking = {
    doctorId,
    date: normalizedDate,
    timeSlot,
    visitType: resolvedVisitType
  };

  return next();
};

module.exports = validateAppointment;
