export const ALLOWED_TIME_SLOTS = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30"
];

export const CLINIC_TIMEZONE = "Asia/Kolkata";

/**
 * Formats an ISO date string or Date into DD/MM/YYYY using UTC components
 * so clinic calendar dates never shift across timezones.
 */
export function formatDateDDMMYYYY(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Formats an amount in Indian Rupees (e.g., ₹500).
 */
export function formatINR(amount) {
  const num = Number(amount);
  if (Number.isNaN(num)) return "₹0";
  return `₹${num.toLocaleString("en-IN")}`;
}

/**
 * Returns today's YYYY-MM-DD calendar date in Asia/Kolkata for date picker min attribute.
 */
export function getClinicTodayYMD(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
}

/**
 * Returns tomorrow's YYYY-MM-DD calendar date in Asia/Kolkata.
 */
export function getClinicTomorrowYMD(now = new Date()) {
  const todayYMD = getClinicTodayYMD(now);
  const [y, m, d] = todayYMD.split("-").map(Number);
  const tomorrowUtc = new Date(Date.UTC(y, m - 1, d + 1, 0, 0, 0, 0));
  return tomorrowUtc.toISOString().slice(0, 10);
}

/**
 * Returns true if the given YYYY-MM-DD date is before today's calendar date in Asia/Kolkata.
 */
export function isPastDateIST(dateYMD, now = new Date()) {
  if (!dateYMD) return true;
  return dateYMD < getClinicTodayYMD(now);
}

/**
 * Returns true if the combined YYYY-MM-DD date and HH:mm slot in Asia/Kolkata (IST)
 * is earlier than or equal to the given current instant.
 */
export function isSlotExpiredIST(dateYMD, timeSlot, now = new Date()) {
  if (!dateYMD || !timeSlot) return true;
  if (isPastDateIST(dateYMD, now)) return true;
  const slotStart = new Date(`${dateYMD}T${timeSlot}:00+05:30`);
  if (Number.isNaN(slotStart.getTime())) return true;
  return slotStart.getTime() <= now.getTime();
}

/**
 * Formats a doctor's consultation schedule strictly from backend-provided
 * consultationHours or availableSlots (never hardcoded).
 */
export function formatDoctorSchedule(doctor) {
  if (!doctor) return "—";

  if (
    Array.isArray(doctor.consultationHours) &&
    doctor.consultationHours.length > 0
  ) {
    return doctor.consultationHours
      .map((session) => `${session.startTime}–${session.endTime}`)
      .join(", ");
  }

  const slots = Array.isArray(doctor.availableSlots)
    ? doctor.availableSlots
    : [];
  if (slots.length === 0) return "Schedule unavailable";

  const toMinutes = (hhmm) => {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  };

  const sorted = [...slots].sort((a, b) => toMinutes(a) - toMinutes(b));
  const ranges = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i += 1) {
    if (toMinutes(sorted[i]) - toMinutes(prev) === 30) {
      prev = sorted[i];
    } else {
      ranges.push(start === prev ? start : `${start}–${prev}`);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  ranges.push(start === prev ? start : `${start}–${prev}`);

  return ranges.join(", ");
}

/**
 * Computes initials for avatar display.
 */
export function getInitials(name) {
  if (!name) return "DR";
  const cleaned = name.replace(/^Dr\.\s*/i, "").trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
