import { Calendar, Clock, Stethoscope, Video, MapPin, XCircle } from "lucide-react";
import StatusBadge, { statusColors } from "./StatusBadge";
import { formatDateDDMMYYYY, formatINR } from "../utils/formatters";

const TIMELINE_STEPS = [
  { key: "booked", label: "Booked" },
  { key: "checked-in", label: "Checked-in" },
  { key: "in-consultation", label: "In Consultation" },
  { key: "completed", label: "Completed" }
];

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel
}) {
  const isVideo = visitType === "video";
  const isBooked = status === "booked";
  const isCancelled = status === "cancelled";
  const activeStepIndex = TIMELINE_STEPS.findIndex((s) => s.key === status);
  const badgeColorName = statusColors[status] || "grey";

  return (
    <article
      data-status-color={badgeColorName}
      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {appointmentNo}
            </span>
            <h3 className="mt-2 flex items-center gap-2 text-base font-bold text-navy dark:text-white">
              <Stethoscope className="h-4 w-4 text-primary dark:text-mint" />
              {doctorName}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isVideo && (
              <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-primary dark:border-teal-800 dark:bg-teal-950/60 dark:text-mint">
                <Video className="h-3 w-3" />
                VIDEO
              </span>
            )}
            <StatusBadge status={status} />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Calendar className="h-4 w-4 text-primary dark:text-mint" />
            <span>{formatDateDDMMYYYY(date)}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Clock className="h-4 w-4 text-primary dark:text-mint" />
            <span>{timeSlot}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            {isVideo ? (
              <Video className="h-4 w-4 text-primary dark:text-mint" />
            ) : (
              <MapPin className="h-4 w-4 text-primary dark:text-mint" />
            )}
            <span className="capitalize">{visitType}</span>
          </div>
          <div className="flex items-center justify-end font-bold text-navy dark:text-white">
            {formatINR(fee)}
          </div>
        </div>

        {/* Visual Appointment Progress Indicator */}
        <div className="mt-4">
          {isCancelled ? (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400">
              <XCircle className="h-3.5 w-3.5" />
              Appointment cancelled — slot released
            </div>
          ) : (
            <div aria-label="Appointment progress">
              <div className="flex items-center justify-between gap-1">
                {TIMELINE_STEPS.map((step, index) => {
                  const completedOrActive =
                    activeStepIndex >= 0 && index <= activeStepIndex;
                  return (
                    <div key={step.key} className="flex flex-1 flex-col items-center">
                      <div className="flex w-full items-center">
                        <div
                          className={`h-1.5 w-full rounded-full transition-colors ${
                            completedOrActive
                              ? "bg-primary dark:bg-mint"
                              : "bg-slate-200 dark:bg-slate-700"
                          }`}
                        />
                      </div>
                      <span
                        className={`mt-1.5 text-[10px] font-medium ${
                          completedOrActive
                            ? "text-primary dark:text-mint"
                            : "text-slate-400 dark:text-slate-500"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {isBooked && typeof onCancel === "function" && (
        <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onCancel(appointmentNo)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
          >
            <XCircle className="h-3.5 w-3.5" />
            Cancel Appointment
          </button>
        </div>
      )}
    </article>
  );
}
