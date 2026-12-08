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
export function getClinicTodayYMD() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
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
