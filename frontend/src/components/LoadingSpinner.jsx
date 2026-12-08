export function AppointmentSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <div className="h-4 w-28 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-5 w-40 rounded bg-slate-200 dark:bg-slate-700" />
        </div>
        <div className="h-5 w-20 rounded-full bg-slate-200 dark:bg-slate-700" />
      </div>
      <div className="mt-4 h-16 rounded-xl bg-slate-100 dark:bg-slate-800" />
      <div className="mt-4 h-3 w-full rounded bg-slate-100 dark:bg-slate-800" />
    </div>
  );
}

export default function LoadingSpinner({ label = "Loading..." }) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 p-8 text-center">
      <div
        role="status"
        aria-label={label}
        className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-primary dark:border-slate-700 dark:border-t-mint"
      />
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
        {label}
      </p>
    </div>
  );
}
