const { ALLOWED_TIME_SLOTS } = require("./constants");

function slotToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
}

/**
 * Generates sorted, deduplicated 30-minute slots from an array of
 * { startTime, endTime } consultation sessions, inclusive of endTime.
 */
function generateSlotsFromSessions(consultationHours) {
  if (!Array.isArray(consultationHours) || consultationHours.length === 0) {
    return [];
  }

  const slotSet = new Set();
  for (const session of consultationHours) {
    if (!session?.startTime || !session?.endTime) continue;
    const startMin = slotToMinutes(session.startTime);
    const endMin = slotToMinutes(session.endTime);
    if (Number.isNaN(startMin) || Number.isNaN(endMin) || startMin > endMin) {
      continue;
    }
    for (const slot of ALLOWED_TIME_SLOTS) {
      const min = slotToMinutes(slot);
      if (min >= startMin && min <= endMin) {
        slotSet.add(slot);
      }
    }
  }

  return ALLOWED_TIME_SLOTS.filter((slot) => slotSet.has(slot));
}

/**
 * Groups an array of permitted slot strings into contiguous
 * { startTime, endTime } consultation sessions.
 */
function groupSlotsIntoSessions(slots) {
  const sorted = ALLOWED_TIME_SLOTS.filter(
    (slot) => Array.isArray(slots) && slots.includes(slot)
  );
  if (sorted.length === 0) return [];

  const sessions = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i += 1) {
    if (slotToMinutes(sorted[i]) - slotToMinutes(prev) === 30) {
      prev = sorted[i];
    } else {
      sessions.push({ startTime: start, endTime: prev });
      start = sorted[i];
      prev = sorted[i];
    }
  }
  sessions.push({ startTime: start, endTime: prev });
  return sessions;
}

/**
 * Resolves a doctor's permitted time slots strictly from their stored schedule.
 */
function getDoctorPermittedSlots(doctor) {
  if (!doctor) return [];
  if (Array.isArray(doctor.consultationHours) && doctor.consultationHours.length > 0) {
    const generated = generateSlotsFromSessions(doctor.consultationHours);
    if (generated.length > 0) {
      return generated;
    }
  }
  if (Array.isArray(doctor.availableSlots) && doctor.availableSlots.length > 0) {
    return ALLOWED_TIME_SLOTS.filter((slot) =>
      doctor.availableSlots.includes(slot)
    );
  }
  return [...ALLOWED_TIME_SLOTS];
}

/**
 * Formats a doctor's consultation hours into a display string (e.g., "09:00–11:00").
 */
function formatConsultationHours(consultationHours, fallbackSlots = []) {
  const sessions =
    Array.isArray(consultationHours) && consultationHours.length > 0
      ? consultationHours
      : groupSlotsIntoSessions(fallbackSlots);

  if (sessions.length === 0) return "No schedule";
  return sessions.map((s) => `${s.startTime}–${s.endTime}`).join(", ");
}

module.exports = {
  generateSlotsFromSessions,
  groupSlotsIntoSessions,
  getDoctorPermittedSlots,
  formatConsultationHours
};
