export default function BrandLogo({ compact = false, lightText = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="17" rx="3" />
          <path d="M8 2v4M16 2v4M3 9h18" />
          <path d="M12 12v5M9.5 14.5h5" stroke="#2DD4BF" strokeWidth="2.2" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <span
            className={`block text-base font-bold tracking-tight ${
              lightText ? "text-white" : "text-navy dark:text-white"
            }`}
          >
            Medi<span className="text-primary dark:text-mint">Slot</span>
          </span>
          <span
            className={`block text-[10px] font-medium ${
              lightText ? "text-slate-300" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            Your Health, Your Time
          </span>
        </div>
      )}
    </div>
  );
}
