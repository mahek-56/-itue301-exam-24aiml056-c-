const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const appointmentEvents = require("../events/appointmentEvents");
const { ALLOWED_STATUS_TRANSITIONS } = require("../utils/constants");
const {
  isPastClinicDate,
  isPastOrCurrentClinicSlot
} = require("../utils/dateUtils");
const { getDoctorPermittedSlots } = require("../utils/scheduleUtils");

function generateAppointmentNumber() {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `MS-${Date.now()}-${randomDigits}`;
}

/**
 * POST /api/v1/appointments
 * Patient-only endpoint to book an appointment with server-side fee calculation,
 * double-booking prevention, and non-blocking event emission.
 */
const bookAppointment = async (req, res, next) => {
  try {
    const { doctorId, date, timeSlot, visitType } = req.validatedBooking;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(400).json({
        success: false,
        message: "Selected doctor does not exist."
      });
    }

    if (!doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: "Selected doctor is currently unavailable for appointments."
      });
    }

    const doctorSlots = getDoctorPermittedSlots(doctor);

    if (!doctorSlots.includes(timeSlot)) {
      return res.status(400).json({
        success: false,
        message:
          "The selected time slot is outside this doctor's consultation hours."
      });
    }

    const existingBooking = await Appointment.findOne({
      doctorId,
      date,
      timeSlot,
      status: { $ne: "cancelled" }
    });

    if (existingBooking) {
      return res.status(409).json({
        success: false,
        message:
          "This time slot is already booked for the selected doctor. Please choose another slot."
      });
    }

    // Server-side authoritative fee calculation (ignores any client-supplied fee)
    const fee =
      visitType === "video"
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    // Re-check against current server IST time immediately before saving
    const now = new Date();
    if (
      isPastClinicDate(date, now) ||
      isPastOrCurrentClinicSlot(date, timeSlot, now)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Cannot book an appointment for a past time slot. Please select a future time slot."
      });
    }

    const appointmentNo = generateAppointmentNumber();

    const appointment = await Appointment.create({
      appointmentNo,
      patientId: req.user.id,
      doctorId: doctor._id,
      date,
      timeSlot,
      visitType,
      fee,
      status: "booked"
    });

    const populated = await Appointment.findById(appointment._id)
      .populate("doctorId", "name specialization consultationFee")
      .populate("patientId", "name email phone");

    // Emit event asynchronously; response does not wait for reminder listener
    appointmentEvents.emit("appointment-booked", {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: appointment.date,
      timeSlot: appointment.timeSlot
    });

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully.",
      data: populated
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/appointments/my
 * Returns appointments belonging to the authenticated patient.
 */
const getMyAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find({
      patientId: req.user.id
    })
      .sort({ date: -1, createdAt: -1 })
      .populate("doctorId", "name specialization consultationFee");

    return res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/appointments/doctor
 * Returns appointments assigned to the authenticated doctor.
 */
const getDoctorAppointments = async (req, res, next) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user.id }).lean();
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "No doctor profile is associated with this account."
      });
    }

    const appointments = await Appointment.find({
      doctorId: doctor._id
    })
      .sort({ date: 1, timeSlot: 1 })
      .populate("patientId", "name email phone")
      .populate("doctorId", "name specialization consultationFee");

    return res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/appointments/:id/cancel
 * Owner-only endpoint to cancel a 'booked' appointment using an atomic conditional update.
 */
const cancelAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment identifier."
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found."
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to cancel another patient's appointment."
      });
    }

    if (appointment.status !== "booked") {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment with status '${appointment.status}'. Only 'booked' appointments can be cancelled.`
      });
    }

    const updated = await Appointment.findOneAndUpdate(
      {
        _id: id,
        patientId: req.user.id,
        status: "booked"
      },
      { $set: { status: "cancelled" } },
      { new: true }
    ).populate("doctorId", "name specialization consultationFee");

    if (!updated) {
      return res.status(400).json({
        success: false,
        message: "Appointment could not be cancelled because its status has already changed."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully.",
      data: updated
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/appointments/:id/status
 * Doctor-only endpoint enforcing strict sequential status progression:
 * booked -> checked-in -> in-consultation -> completed
 */
const updateAppointmentStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status: targetStatus } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment identifier."
      });
    }

    if (!targetStatus || typeof targetStatus !== "string") {
      return res.status(400).json({
        success: false,
        message: "Target status is required."
      });
    }

    const doctor = await Doctor.findOne({ userId: req.user.id }).lean();
    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: "No doctor profile is linked to your account."
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found."
      });
    }

    if (appointment.doctorId.toString() !== doctor._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to update another doctor's appointment."
      });
    }

    if (appointment.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cancelled appointments cannot be updated."
      });
    }

    if (appointment.status === "completed") {
      return res.status(400).json({
        success: false,
        message: "Completed appointments cannot be modified."
      });
    }

    const nextAllowedStatus = ALLOWED_STATUS_TRANSITIONS[appointment.status];
    if (targetStatus !== nextAllowedStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${appointment.status}' to '${targetStatus}'. Next valid status is '${nextAllowedStatus}'.`
      });
    }

    const updated = await Appointment.findOneAndUpdate(
      {
        _id: id,
        doctorId: doctor._id,
        status: appointment.status
      },
      { $set: { status: targetStatus } },
      { new: true }
    )
      .populate("patientId", "name email phone")
      .populate("doctorId", "name specialization consultationFee");

    if (!updated) {
      return res.status(400).json({
        success: false,
        message: "Status update failed because the appointment state changed concurrently."
      });
    }

    return res.status(200).json({
      success: true,
      message: `Appointment status updated to '${targetStatus}'.`,
      data: updated
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  bookAppointment,
  getMyAppointments,
  getDoctorAppointments,
  cancelAppointment,
  updateAppointmentStatus
};
