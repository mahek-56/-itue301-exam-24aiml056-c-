import { Check, Clock, Stethoscope } from "lucide-react";
import { formatDoctorSchedule, formatINR, getInitials } from "../utils/formatters";

export default function DoctorCard({ doctor, selected = false, onSelect }) {
  const available = Boolean(doctor.isAvailable);
  const scheduleLabel = formatDoctorSchedule(doctor);

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${
        selected
          ? "border-primary bg-teal-50/40 ring-2 ring-primary/20 dark:border-mint dark:bg-teal-950/20"
          : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-navy text-sm font-bold text-white dark:bg-primary">
              {getInitials(doctor.name)}
            </div>
            <div>
              <h3 className="text-base font-bold text-navy dark:text-white">
                {doctor.name}
              </h3>
              <p className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Stethoscope className="h-3.5 w-3.5 text-primary dark:text-mint" />
                {doctor.specialization}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              available
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
            }`}
          >
            {available ? "Available" : "Unavailable"}
          </span>
        </div>

        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm dark:bg-slate-800/60">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Consultation Fee</span>
            <span className="font-bold text-navy dark:text-white">
              {formatINR(doctor.consultationFee)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-xs dark:border-slate-700/70">
            <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5 text-primary dark:text-mint" />
              Timings
            </span>
            <span className="text-right font-semibold text-navy dark:text-slate-200">
              {scheduleLabel}
            </span>
          </div>
        </div>
      </div>

      {typeof onSelect === "function" && (
        <button
          type="button"
          disabled={!available}
          onClick={() => onSelect(doctor)}
          className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
            !available
              ? "cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
              : selected
              ? "bg-primary text-white"
              : "bg-navy text-white hover:bg-navy-light dark:bg-primary dark:hover:bg-primary-600"
          }`}
        >
          {selected && <Check className="h-4 w-4" />}
          {!available
            ? "Currently Unavailable"
            : selected
            ? "Selected Doctor"
            : "Select Doctor"}
        </button>
      )}
    </div>
  );
}
