const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Appointment = require("../models/Appointment");

/**
 * GET /api/v1/admin/dashboard
 * Returns real-time clinic overview statistics, distributions, doctors, and recent appointments.
 */
const getAdminDashboard = async (_req, res, next) => {
  try {
    const [
      totalPatients,
      totalDoctors,
      availableDoctors,
      totalAppointments,
      completedAppointments,
      cancelledAppointments,
      statusAggregation,
      visitTypeAggregation,
      doctors,
      recentAppointments
    ] = await Promise.all([
      User.countDocuments({ role: "patient" }),
      Doctor.countDocuments(),
      Doctor.countDocuments({ isAvailable: true }),
      Appointment.countDocuments(),
      Appointment.countDocuments({ status: "completed" }),
      Appointment.countDocuments({ status: "cancelled" }),
      Appointment.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } }
      ]),
      Appointment.aggregate([
        { $group: { _id: "$visitType", count: { $sum: 1 } } }
      ]),
      Doctor.find().sort({ name: 1 }).lean(),
      Appointment.find()
        .sort({ createdAt: -1 })
        .limit(50)
        .populate("patientId", "name email")
        .populate("doctorId", "name specialization")
        .lean()
    ]);

    const statusDistribution = statusAggregation.map((item) => ({
      status: item._id,
      count: item.count
    }));

    const visitTypeDistribution = visitTypeAggregation.map((item) => ({
      visitType: item._id,
      count: item.count
    }));

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalPatients,
          totalDoctors,
          availableDoctors,
          totalAppointments,
          completedAppointments,
          cancelledAppointments
        },
        statusDistribution,
        visitTypeDistribution,
        doctors,
        recentAppointments
      }
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/admin/appointments
 * Returns all clinic appointments for admin monitoring.
 */
const getAllAppointmentsAdmin = async (_req, res, next) => {
  try {
    const appointments = await Appointment.find()
      .sort({ date: -1, createdAt: -1 })
      .populate("patientId", "name email")
      .populate("doctorId", "name specialization")
      .lean();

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
 * GET /api/v1/admin/doctors
 * Returns all doctors for admin overview.
 */
const getAllDoctorsAdmin = async (_req, res, next) => {
  try {
    const doctors = await Doctor.find().sort({ name: 1 }).lean();
    return res.status(200).json({
      success: true,
      count: doctors.length,
      data: doctors
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAdminDashboard,
  getAllAppointmentsAdmin,
  getAllDoctorsAdmin
};
