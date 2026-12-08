const mongoose = require("mongoose");
const {
  ALLOWED_TIME_SLOTS,
  VISIT_TYPES,
  APPOINTMENT_STATUSES,
  ACTIVE_APPOINTMENT_STATUSES
} = require("../utils/constants");

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: {
      type: String,
      required: [true, "Appointment number is required"],
      unique: true,
      trim: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Patient reference is required"]
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: [true, "Doctor reference is required"]
    },
    date: {
      type: Date,
      required: [true, "Appointment date is required"]
    },
    timeSlot: {
      type: String,
      enum: {
        values: ALLOWED_TIME_SLOTS,
        message: "Time slot must be one of the permitted clinic slots"
      },
      required: [true, "Time slot is required"]
    },
    visitType: {
      type: String,
      enum: {
        values: VISIT_TYPES,
        message: "Visit type must be in-person or video"
      },
      default: "in-person"
    },
    fee: {
      type: Number,
      required: [true, "Consultation fee is required"],
      min: [0, "Fee cannot be negative"]
    },
    status: {
      type: String,
      enum: {
        values: APPOINTMENT_STATUSES,
        message: "Invalid appointment status"
      },
      default: "booked"
    }
  },
  {
    timestamps: true,
    collection: "Appointment"
  }
);

// Mandatory compound indexes
appointmentSchema.index(
  { doctorId: 1, date: 1, timeSlot: 1 },
  { name: "idx_doctor_date_slot" }
);

appointmentSchema.index(
  { patientId: 1, date: -1 },
  { name: "idx_patient_date" }
);

// Partial unique compound index preventing concurrent double-booking of active slots
// while allowing re-booking once an appointment is cancelled.
appointmentSchema.index(
  { doctorId: 1, date: 1, timeSlot: 1 },
  {
    name: "uniq_active_doctor_date_slot",
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_APPOINTMENT_STATUSES }
    }
  }
);

module.exports = mongoose.model("Appointment", appointmentSchema, "Appointment");
