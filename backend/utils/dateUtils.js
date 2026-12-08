const CLINIC_TIMEZONE = "Asia/Kolkata";

/**
 * Returns today's calendar date string (YYYY-MM-DD) in the clinic timezone (Asia/Kolkata).
 */
function getClinicTodayDateString() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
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
function isPastClinicDate(utcDate) {
  const todayStr = getClinicTodayDateString();
  const todayUtc = parseNormalizedUTCDate(todayStr);
  return utcDate.getTime() < todayUtc.getTime();
}

module.exports = {
  CLINIC_TIMEZONE,
  getClinicTodayDateString,
  parseNormalizedUTCDate,
  isPastClinicDate
};
