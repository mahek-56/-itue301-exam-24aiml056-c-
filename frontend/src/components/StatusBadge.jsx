export const statusColors = {
  booked: "blue",
  "checked-in": "teal",
  "in-consultation": "orange",
  completed: "green",
  cancelled: "grey"
};

const COLOR_STYLES = {
  blue: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
  teal: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800",
  orange:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  green:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  grey: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
};

export default function StatusBadge({ status }) {
  const colorKey = statusColors[status] || "grey";
  const badgeClasses = COLOR_STYLES[colorKey] || COLOR_STYLES.grey;

  return (
    <span
      data-color={colorKey}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeClasses}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
