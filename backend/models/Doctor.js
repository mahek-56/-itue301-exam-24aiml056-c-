const mongoose = require("mongoose");
const { ALLOWED_TIME_SLOTS } = require("../utils/constants");
const {
  generateSlotsFromSessions,
  groupSlotsIntoSessions
} = require("../utils/scheduleUtils");

const consultationSessionSchema = new mongoose.Schema(
  {
    startTime: {
      type: String,
      required: [true, "Session startTime is required"],
      enum: {
        values: ALLOWED_TIME_SLOTS,
        message: "startTime must be one of the permitted clinic slots"
      }
    },
    endTime: {
      type: String,
      required: [true, "Session endTime is required"],
      enum: {
        values: ALLOWED_TIME_SLOTS,
        message: "endTime must be one of the permitted clinic slots"
      }
    }
  },
  { _id: false }
);

const doctorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Doctor name is required"],
      trim: true
    },
    specialization: {
      type: String,
      required: [true, "Specialization is required"],
      trim: true
    },
    consultationFee: {
      type: Number,
      required: [true, "Consultation fee is required"],
      min: [100, "Consultation fee must be at least ₹100"],
      max: [5000, "Consultation fee cannot exceed ₹5000"]
    },
    isAvailable: {
      type: Boolean,
      default: true
    },
    consultationHours: {
      type: [consultationSessionSchema],
      default: () => [{ startTime: "09:00", endTime: "12:30" }],
      validate: {
        validator: (sessions) =>
          Array.isArray(sessions) &&
          sessions.length > 0 &&
          generateSlotsFromSessions(sessions).length > 0,
        message: "Doctor must have at least one valid consultation session"
      }
    },
    availableSlots: {
      type: [String],
      enum: {
        values: ALLOWED_TIME_SLOTS,
        message: "Each slot must be one of the eight permitted clinic slots"
      },
      default: () => [...ALLOWED_TIME_SLOTS]
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      unique: true,
      sparse: true
    }
  },
  {
    timestamps: true,
    collection: "Doctor"
  }
);

// Keep consultationHours and availableSlots synchronized on save
doctorSchema.pre("validate", function syncSchedule(next) {
  if (this.isModified("availableSlots") && !this.isModified("consultationHours")) {
    const grouped = groupSlotsIntoSessions(this.availableSlots);
    if (grouped.length > 0) {
      this.consultationHours = grouped;
    }
  } else if (
    Array.isArray(this.consultationHours) &&
    this.consultationHours.length > 0
  ) {
    const generated = generateSlotsFromSessions(this.consultationHours);
    if (generated.length > 0) {
      this.availableSlots = generated;
    }
  }
  next();
});

module.exports = mongoose.model("Doctor", doctorSchema, "Doctor");
