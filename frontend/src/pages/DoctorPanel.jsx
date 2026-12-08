import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Stethoscope,
  Users,
  Video
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import AppLayout from "../components/AppLayout";
import StatusBadge from "../components/StatusBadge";
import LoadingSpinner from "../components/LoadingSpinner";
import EmptyState from "../components/EmptyState";
import {
  ALLOWED_TIME_SLOTS,
  formatDateDDMMYYYY,
  formatDoctorSchedule,
  formatINR,
  getClinicTodayYMD,
  getInitials
} from "../utils/formatters";

const NEXT_ACTION_BY_STATUS = {
  booked: {
    nextStatus: "checked-in",
    label: "Mark as Checked-in"
  },
  "checked-in": {
    nextStatus: "in-consultation",
    label: "Start Consultation"
  },
  "in-consultation": {
    nextStatus: "completed",
    label: "Complete Consultation"
  }
};

export default function DoctorPanel() {
  const { logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [doctorProfile, setDoctorProfile] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [updatingAppointmentId, setUpdatingAppointmentId] = useState(null);
  const [editingSlots, setEditingSlots] = useState(false);
  const [draftSlots, setDraftSlots] = useState(ALLOWED_TIME_SLOTS);
  const [savingSlots, setSavingSlots] = useState(false);

  const [activeTab, setActiveTab] = useState("all");
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  const todayYMD = getClinicTodayYMD();

  const loadDoctorWorkspace = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [profileRes, apptRes] = await Promise.all([
        api.get("/doctors/me"),
        api.get("/appointments/doctor")
      ]);
      const loadedDoctor = profileRes.data?.data || null;
      setDoctorProfile(loadedDoctor);
      setDraftSlots(
        Array.isArray(loadedDoctor?.availableSlots) &&
          loadedDoctor.availableSlots.length > 0
          ? loadedDoctor.availableSlots
          : ALLOWED_TIME_SLOTS
      );
      setAppointments(apptRes.data?.data || []);
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }
      setError(
        err.response?.data?.message ||
          "Unable to load doctor schedule. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [logout, navigate]);

  useEffect(() => {
    loadDoctorWorkspace();
  }, [loadDoctorWorkspace]);

  const handleToggleAvailability = async () => {
    if (!doctorProfile?._id) return;
    setTogglingAvailability(true);
    const nextAvailability = !doctorProfile.isAvailable;
    try {
      const response = await api.patch(`/doctors/${doctorProfile._id}`, {
        isAvailable: nextAvailability
      });
      setDoctorProfile(response.data?.data);
      showToast(
        `Availability updated to ${
          nextAvailability ? "Available" : "Unavailable"
        }.`,
        "success"
      );
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }
      showToast(
        err.response?.data?.message || "Failed to update availability.",
        "error"
      );
    } finally {
      setTogglingAvailability(false);
    }
  };

  const handleToggleSlot = (slot) => {
    setDraftSlots((prev) => {
      if (prev.includes(slot)) {
        if (prev.length === 1) {
          showToast("At least one time slot must remain active.", "error");
          return prev;
        }
        return prev.filter((s) => s !== slot);
      }
      return ALLOWED_TIME_SLOTS.filter((s) => s === slot || prev.includes(s));
    });
  };

  const handleSaveSlotTimings = async () => {
    if (!doctorProfile?._id || draftSlots.length === 0) return;
    setSavingSlots(true);
    try {
      const response = await api.patch(`/doctors/${doctorProfile._id}`, {
        availableSlots: draftSlots
      });
      const updated = response.data?.data;
      setDoctorProfile(updated);
      setDraftSlots(updated?.availableSlots || draftSlots);
      setEditingSlots(false);
      showToast("Clinic slot timings updated successfully.", "success");
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }
      showToast(
        err.response?.data?.message || "Failed to update slot timings.",
        "error"
      );
    } finally {
      setSavingSlots(false);
    }
  };

  const handleAdvanceStatus = async (appointmentId, nextStatus) => {
    setUpdatingAppointmentId(appointmentId);
    try {
      const response = await api.patch(`/appointments/${appointmentId}/status`, {
        status: nextStatus
      });
      const updated = response.data?.data;
      setAppointments((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      showToast(`Appointment updated to ${nextStatus}.`, "success");
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }
      showToast(
        err.response?.data?.message || "Failed to update appointment status.",
        "error"
      );
    } finally {
      setUpdatingAppointmentId(null);
    }
  };

  const todaysAppointments = useMemo(
    () =>
      appointments.filter(
        (a) => new Date(a.date).toISOString().slice(0, 10) === todayYMD
      ),
    [appointments, todayYMD]
  );

  const upcomingAppointments = useMemo(
    () =>
      appointments.filter((a) =>
        ["booked", "checked-in", "in-consultation"].includes(a.status)
      ),
    [appointments]
  );

  const completedAppointments = useMemo(
    () => appointments.filter((a) => a.status === "completed"),
    [appointments]
  );

  const displayedAppointments = useMemo(() => {
    const baseList =
      activeTab === "today"
        ? todaysAppointments
        : activeTab === "upcoming"
        ? upcomingAppointments
        : activeTab === "completed"
        ? completedAppointments
        : appointments;

    return baseList.filter((item) => {
      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        (item.appointmentNo || "").toLowerCase().includes(q) ||
        (item.patientId?.name || "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [
    activeTab,
    appointments,
    todaysAppointments,
    upcomingAppointments,
    completedAppointments,
    statusFilter,
    searchQuery
  ]);

  return (
    <AppLayout>
      <div className="space-y-6">
        {loading ? (
          <LoadingSpinner label="Loading doctor schedule..." />
        ) : error ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            <p className="text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={loadDoctorWorkspace}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Doctor Profile & Availability Header */}
            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-navy text-lg font-bold text-white dark:bg-primary">
                  {getInitials(doctorProfile?.name)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-extrabold text-navy dark:text-white">
                      {doctorProfile?.name || "Doctor Panel"}
                    </h1>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        doctorProfile?.isAvailable
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {doctorProfile?.isAvailable ? "Available" : "Unavailable"}
                    </span>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Stethoscope className="h-4 w-4 text-primary dark:text-mint" />
                      {doctorProfile?.specialization}
                    </span>
                    <span>•</span>
                    <span className="font-semibold text-navy dark:text-slate-200">
                      Consultation Fee: {formatINR(doctorProfile?.consultationFee)}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-primary dark:text-mint" />
                      {formatDoctorSchedule(doctorProfile)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDraftSlots(
                      doctorProfile?.availableSlots?.length
                        ? doctorProfile.availableSlots
                        : ALLOWED_TIME_SLOTS
                    );
                    setEditingSlots((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
                >
                  <Clock className="h-4 w-4 text-primary dark:text-mint" />
                  {editingSlots ? "Close Slot Editor" : "Manage Slot Timings"}
                </button>
                <button
                  type="button"
                  disabled={togglingAvailability}
                  onClick={handleToggleAvailability}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60 ${
                    doctorProfile?.isAvailable
                      ? "border border-slate-300 bg-white text-navy hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      : "bg-primary text-white hover:bg-primary-800"
                  }`}
                >
                  <Activity className="h-4 w-4" />
                  {togglingAvailability
                    ? "Updating..."
                    : doctorProfile?.isAvailable
                    ? "Mark as Unavailable"
                    : "Mark as Available"}
                </button>
              </div>
            </section>

            {editingSlots && (
              <section className="rounded-2xl border border-teal-200 bg-white p-5 shadow-sm dark:border-teal-900 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-navy dark:text-white">
                      Configure Available Time Slots
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Select the clinic slots when patients can book appointments with you.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={savingSlots}
                      onClick={() => setEditingSlots(false)}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={savingSlots}
                      onClick={handleSaveSlotTimings}
                      className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-800 disabled:opacity-60"
                    >
                      {savingSlots ? "Saving..." : "Save Slot Timings"}
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ALLOWED_TIME_SLOTS.map((slot) => {
                    const active = draftSlots.includes(slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => handleToggleSlot(slot)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? "border-primary bg-primary text-white"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Daily Stats */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Today&apos;s Appointments
                  </span>
                  <Clock className="h-5 w-5 text-primary dark:text-mint" />
                </div>
                <p className="mt-3 text-3xl font-extrabold text-navy dark:text-white">
                  {todaysAppointments.length}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Active Patient Queue
                  </span>
                  <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <p className="mt-3 text-3xl font-extrabold text-navy dark:text-white">
                  {upcomingAppointments.length}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Completed Visits
                  </span>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <p className="mt-3 text-3xl font-extrabold text-navy dark:text-white">
                  {completedAppointments.length}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Total Assigned
                  </span>
                  <CalendarCheck2 className="h-5 w-5 text-slate-500" />
                </div>
                <p className="mt-3 text-3xl font-extrabold text-navy dark:text-white">
                  {appointments.length}
                </p>
              </div>
            </section>

            {/* Tabs & Filters */}
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-center dark:border-slate-800">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "all", label: `All (${appointments.length})` },
                    { id: "today", label: `Today (${todaysAppointments.length})` },
                    {
                      id: "upcoming",
                      label: `Active Queue (${upcomingAppointments.length})`
                    },
                    {
                      id: "completed",
                      label: `Completed (${completedAppointments.length})`
                    }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                        activeTab === tab.id
                          ? "bg-primary text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search patient or #..."
                      aria-label="Search doctor appointments"
                      className="rounded-xl border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter appointments by status"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {[
                      "All",
                      "booked",
                      "checked-in",
                      "in-consultation",
                      "completed",
                      "cancelled"
                    ].map((s) => (
                      <option key={s} value={s}>
                        Status: {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {displayedAppointments.length === 0 ? (
                <EmptyState
                  title="No appointments in this view"
                  description="Appointments assigned to your schedule will appear here."
                />
              ) : (
                <div className="space-y-3">
                  {displayedAppointments.map((appt) => {
                    const nextAction = NEXT_ACTION_BY_STATUS[appt.status];
                    const isBusy = updatingAppointmentId === appt._id;

                    return (
                      <div
                        key={appt._id}
                        className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-primary dark:text-mint">
                              {appt.appointmentNo}
                            </span>
                            <StatusBadge status={appt.status} />
                            {appt.visitType === "video" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-primary dark:bg-teal-950/60 dark:text-mint">
                                <Video className="h-3 w-3" />
                                VIDEO
                              </span>
                            )}
                          </div>
                          <p className="text-base font-bold text-navy dark:text-white">
                            {appt.patientId?.name || "Patient"}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {formatDateDDMMYYYY(appt.date)} • {appt.timeSlot} •{" "}
                            <span className="capitalize">{appt.visitType}</span> •{" "}
                            {formatINR(appt.fee)}
                            {appt.patientId?.phone
                              ? ` • Ph: ${appt.patientId.phone}`
                              : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {nextAction ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleAdvanceStatus(
                                  appt._id,
                                  nextAction.nextStatus
                                )
                              }
                              className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary-800 disabled:opacity-60"
                            >
                              {isBusy ? "Updating..." : nextAction.label}
                            </button>
                          ) : (
                            <span className="text-xs font-medium text-slate-400">
                              {appt.status === "completed"
                                ? "Visit finalized"
                                : "Cancelled"}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppLayout>
  );
}
