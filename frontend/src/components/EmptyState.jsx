export default function EmptyState({
  title = "Nothing to display",
  description = "There are no matching records right now.",
  actionLabel,
  onAction
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
      <svg
        viewBox="0 0 120 96"
        className="mb-4 h-20 w-24 text-primary/80 dark:text-mint/80"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="18"
          y="16"
          width="84"
          height="66"
          rx="12"
          className="fill-teal-50 stroke-primary/30 dark:fill-slate-800 dark:stroke-mint/30"
          strokeWidth="2"
        />
        <path
          d="M42 10v12M78 10v12M18 34h84"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M60 47v16M52 55h16"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <h3 className="text-base font-bold text-navy dark:text-white">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>
      {actionLabel && typeof onAction === "function" && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-800"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
