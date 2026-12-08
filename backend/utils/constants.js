const ALLOWED_TIME_SLOTS = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30"
];

const VISIT_TYPES = ["in-person", "video"];

const APPOINTMENT_STATUSES = [
  "booked",
  "checked-in",
  "in-consultation",
  "completed",
  "cancelled"
];

const ACTIVE_APPOINTMENT_STATUSES = [
  "booked",
  "checked-in",
  "in-consultation",
  "completed"
];

const ALLOWED_STATUS_TRANSITIONS = {
  booked: "checked-in",
  "checked-in": "in-consultation",
  "in-consultation": "completed"
};

const ROLES = ["patient", "doctor", "admin"];

module.exports = {
  ALLOWED_TIME_SLOTS,
  VISIT_TYPES,
  APPOINTMENT_STATUSES,
  ACTIVE_APPOINTMENT_STATUSES,
  ALLOWED_STATUS_TRANSITIONS,
  ROLES
};
