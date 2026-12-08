const CLINIC_TIMEZONE = "Asia/Kolkata";

/**
 * Returns today's calendar date string (YYYY-MM-DD) in the clinic timezone (Asia/Kolkata).
 */
function getClinicTodayDateString(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
}

/**
 * Parses a date input (YYYY-MM-DD or ISO string) and normalizes it to midnight UTC.
 * Returns null if invalid.
 */
function parseNormalizedUTCDate(input) {
  if (!input || typeof input !== "string") {
    return null;
  }

  const trimmed = input.trim();
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(trimmed);
  if (!ymdMatch) {
    return null;
  }

  const year = Number(ymdMatch[1]);
  const month = Number(ymdMatch[2]);
  const day = Number(ymdMatch[3]);

  // Verify the full string is valid if it includes a time portion
  if (trimmed.length > 10) {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return null;
    }
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  return utcDate;
}

/**
 * Checks whether a midnight-UTC Date is before today's calendar date in Asia/Kolkata.
 */
function isPastClinicDate(utcDate, now = new Date()) {
  const todayStr = getClinicTodayDateString(now);
  const todayUtc = parseNormalizedUTCDate(todayStr);
  return utcDate.getTime() < todayUtc.getTime();
}

/**
 * Converts a midnight-UTC calendar date and HH:mm clinic timeSlot into an exact
 * Date representing that instant in Asia/Kolkata (IST, UTC+05:30).
 */
function getClinicSlotStartDate(utcDate, timeSlot) {
  if (!(utcDate instanceof Date) || Number.isNaN(utcDate.getTime())) {
    return null;
  }
  if (typeof timeSlot !== "string" || !/^\d{2}:\d{2}$/.test(timeSlot)) {
    return null;
  }
  const dateYMD = utcDate.toISOString().slice(0, 10);
  const slotDate = new Date(`${dateYMD}T${timeSlot}:00+05:30`);
  if (Number.isNaN(slotDate.getTime())) {
    return null;
  }
  return slotDate;
}

/**
 * Checks whether the combined clinic date and timeSlot (interpreted in Asia/Kolkata)
 * is earlier than or equal to the current server time.
 */
function isPastOrCurrentClinicSlot(utcDate, timeSlot, now = new Date()) {
  const slotStart = getClinicSlotStartDate(utcDate, timeSlot);
  if (!slotStart) {
    return true;
  }
  return slotStart.getTime() <= now.getTime();
}

module.exports = {
  CLINIC_TIMEZONE,
  getClinicTodayDateString,
  parseNormalizedUTCDate,
  isPastClinicDate,
  getClinicSlotStartDate,
  isPastOrCurrentClinicSlot
};
