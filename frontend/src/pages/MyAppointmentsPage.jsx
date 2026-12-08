import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarPlus, RefreshCw, RotateCcw, Search } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import AppLayout from "../components/AppLayout";
import AppointmentCard from "../components/AppointmentCard";
import ConfirmModal from "../components/ConfirmModal";
import EmptyState from "../components/EmptyState";
import { AppointmentSkeleton } from "../components/LoadingSpinner";

const STATUS_OPTIONS = [
  "All",
  "booked",
  "checked-in",
  "in-consultation",
  "completed",
  "cancelled"
];

const VISIT_TYPE_OPTIONS = ["All", "in-person", "video"];

export default function MyAppointmentsPage() {
  const { role, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Mandatory three states
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Client-side filter & search controls (never trigger extra API calls)
  const [status, setStatus] = useState("All");
  const [type, setType] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState("newest");

  // Cancellation modal state
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchAppointments = useCallback(async () => {
    if (role !== "patient") {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await api.get("/appointments/my");
      setAppointments(response.data?.data || []);
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }
      setError("Unable to load your appointments. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [role, logout, navigate]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const filteredAppointments = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    const matched = appointments
      .filter(
        (a) =>
          (status === "All" || a.status === status) &&
          (type === "All" || a.visitType === type)
      )
      .filter((a) => {
        if (!query) return true;
        const apptNo = (a.appointmentNo || "").toLowerCase();
        const docName = (a.doctorId?.name || "").toLowerCase();
        return apptNo.includes(query) || docName.includes(query);
      });

    return [...matched].sort((a, b) => {
      const diff = new Date(a.date) - new Date(b.date);
      return sortOrder === "oldest" ? diff : -diff;
    });
  }, [appointments, status, type, searchTerm, sortOrder]);

  const handleRequestCancel = (appointmentNo) => {
    const found = appointments.find((a) => a.appointmentNo === appointmentNo);
    if (found) {
      setCancelTarget(found);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget?._id) return;
    setCancelling(true);
    try {
      const response = await api.patch(`/appointments/${cancelTarget._id}/cancel`);
      const updatedAppointment = response.data?.data;

      // Update only the affected appointment in React state without full re-fetch
      setAppointments((prev) =>
        prev.map((item) =>
          item._id === updatedAppointment._id ? updatedAppointment : item
        )
      );

      showToast(
        `Appointment ${updatedAppointment.appointmentNo} has been cancelled.`,
        "success"
      );
      setCancelTarget(null);
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }
      const message =
        err.response?.data?.message || "Failed to cancel appointment.";
      showToast(message, "error");
    } finally {
      setCancelling(false);
    }
  };

  const resetFilters = () => {
    setStatus("All");
    setType("All");
    setSearchTerm("");
    setSortOrder("newest");
  };

  if (role && role !== "patient") {
    return (
      <AppLayout>
        <EmptyState
          title="Patient Appointments View"
          description="This view displays appointments booked by patients. Use your role portal to manage clinic operations."
          actionLabel={
            role === "admin" ? "Go to Admin Dashboard" : "Go to Doctor Panel"
          }
          onAction={() =>
            navigate(role === "admin" ? "/admin" : "/doctor", { replace: true })
          }
        />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold text-navy dark:text-white">
              My Appointments
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Track visit status, filter by mode or status, and cancel eligible
              bookings.
            </p>
          </div>
          <Link
            to="/book"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-800"
          >
            <CalendarPlus className="h-4 w-4" />
            Book Appointment
          </Link>
        </div>

        {/* Filter Bar */}
        <section className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search appointment # or doctor..."
              aria-label="Search appointments"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-4 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Filter by status"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  Status: {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              aria-label="Filter by visit type"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {VISIT_TYPE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  Visit: {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              aria-label="Sort by appointment date"
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
            <button
              type="button"
              onClick={resetFilters}
              title="Reset filters"
              aria-label="Reset filters"
              className="rounded-xl border border-slate-300 px-3 py-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <AppointmentSkeleton />
            <AppointmentSkeleton />
            <AppointmentSkeleton />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
          >
            <p className="text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={fetchAppointments}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-700"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        ) : appointments.length === 0 ? (
          <EmptyState
            title="You have no appointments yet"
            description="Book a consultation with any available clinic specialist to get started."
            actionLabel="Book an Appointment"
            onAction={() => navigate("/book")}
          />
        ) : filteredAppointments.length === 0 ? (
          <EmptyState
            title="No matching appointments"
            description="No appointments matched the selected status and visit type filters."
            actionLabel="Reset Filters"
            onAction={resetFilters}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredAppointments.map((appt) => (
              <AppointmentCard
                key={appt._id}
                appointmentNo={appt.appointmentNo}
                doctorName={appt.doctorId?.name || "Clinic Doctor"}
                date={appt.date}
                timeSlot={appt.timeSlot}
                visitType={appt.visitType}
                status={appt.status}
                fee={appt.fee}
                onCancel={handleRequestCancel}
              />
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Appointment?"
        message={
          cancelTarget
            ? `Are you sure you want to cancel appointment ${cancelTarget.appointmentNo} with ${
                cancelTarget.doctorId?.name || "your doctor"
              } on ${cancelTarget.timeSlot}? This slot will be released immediately.`
            : ""
        }
        confirmLabel="Yes, Cancel Appointment"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onClose={() => !cancelling && setCancelTarget(null)}
      />
    </AppLayout>
  );
}
