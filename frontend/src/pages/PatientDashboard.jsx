import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Clock,
  RefreshCw,
  Stethoscope,
  XCircle
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell
} from "recharts";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../components/AppLayout";
import StatusBadge from "../components/StatusBadge";
import EmptyState from "../components/EmptyState";
import { AppointmentSkeleton } from "../components/LoadingSpinner";
import { formatDateDDMMYYYY, formatINR, getInitials } from "../utils/formatters";

const BAR_COLORS = {
  booked: "#2563EB",
  "checked-in": "#0F766E",
  "in-consultation": "#D97706",
  completed: "#059669",
  cancelled: "#64748B"
};

export default function PatientDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [apptRes, docRes] = await Promise.all([
        api.get("/appointments/my"),
        api.get("/doctors")
      ]);
      setAppointments(apptRes.data?.data || []);
      setDoctors(docRes.data?.data || []);
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }
      setError("Unable to load dashboard data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [logout, navigate]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const totalAppointments = appointments.length;
  const upcomingAppointments = appointments.filter((a) =>
    ["booked", "checked-in", "in-consultation"].includes(a.status)
  );
  const completedCount = appointments.filter(
    (a) => a.status === "completed"
  ).length;
  const cancelledCount = appointments.filter(
    (a) => a.status === "cancelled"
  ).length;

  const nextScheduled = [...upcomingAppointments].sort((a, b) => {
    const dateDiff = new Date(a.date) - new Date(b.date);
    if (dateDiff !== 0) return dateDiff;
    return String(a.timeSlot).localeCompare(String(b.timeSlot));
  })[0];

  const recentActivity = appointments.slice(0, 4);

  const chartData = [
    "booked",
    "checked-in",
    "in-consultation",
    "completed",
    "cancelled"
  ].map((statusKey) => ({
    status: statusKey,
    count: appointments.filter((a) => a.status === statusKey).length
  }));

  const availableDoctors = doctors.filter((d) => d.isAvailable).slice(0, 3);

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Welcome Banner */}
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary dark:text-mint">
              Patient Portal
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-navy dark:text-white">
              Welcome back, {user?.name || "Patient"}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Manage your upcoming consultations and book new specialist slots.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/my-appointments"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ClipboardList className="h-4 w-4" />
              View All Appointments
            </Link>
            <Link
              to="/book"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-800"
            >
              <CalendarPlus className="h-4 w-4" />
              Quick Book Appointment
            </Link>
          </div>
        </section>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            <span>{error}</span>
            <button
              type="button"
              onClick={fetchDashboardData}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Total Appointments
              </span>
              <ClipboardList className="h-5 w-5 text-primary dark:text-mint" />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-navy dark:text-white">
              {loading ? "—" : totalAppointments}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Upcoming Visits
              </span>
              <CalendarCheck2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-navy dark:text-white">
              {loading ? "—" : upcomingAppointments.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Completed
              </span>
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-navy dark:text-white">
              {loading ? "—" : completedCount}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Cancelled
              </span>
              <XCircle className="h-5 w-5 text-slate-500" />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-navy dark:text-white">
              {loading ? "—" : cancelledCount}
            </p>
          </div>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <AppointmentSkeleton />
            <AppointmentSkeleton />
          </div>
        ) : totalAppointments === 0 ? (
          <EmptyState
            title="No appointments scheduled yet"
            description="Start by selecting one of our available specialists and booking your preferred time slot."
            actionLabel="Book Your First Appointment"
            onAction={() => navigate("/book")}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Next Scheduled Appointment + Recent Activity */}
            <div className="space-y-6 lg:col-span-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-bold text-navy dark:text-white">
                  Next Scheduled Appointment
                </h2>
                {nextScheduled ? (
                  <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-teal-100 bg-teal-50/50 p-4 sm:flex-row sm:items-center dark:border-teal-900 dark:bg-teal-950/30">
                    <div>
                      <span className="font-mono text-xs font-semibold text-primary dark:text-mint">
                        {nextScheduled.appointmentNo}
                      </span>
                      <p className="mt-1 text-lg font-bold text-navy dark:text-white">
                        {nextScheduled.doctorId?.name || "Clinic Specialist"}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {nextScheduled.doctorId?.specialization || "Consultation"} •{" "}
                        <span className="capitalize">{nextScheduled.visitType}</span>
                      </p>
                    </div>
                    <div className="flex flex-col items-start gap-2 sm:items-end">
                      <StatusBadge status={nextScheduled.status} />
                      <div className="flex items-center gap-3 text-sm font-semibold text-navy dark:text-slate-200">
                        <span>{formatDateDDMMYYYY(nextScheduled.date)}</span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-primary dark:text-mint" />
                          {nextScheduled.timeSlot}
                        </span>
                        <span>{formatINR(nextScheduled.fee)}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                    You have no upcoming appointments right now.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-navy dark:text-white">
                    Recent Appointment Activity
                  </h2>
                  <Link
                    to="/my-appointments"
                    className="text-xs font-semibold text-primary hover:underline dark:text-mint"
                  >
                    See all
                  </Link>
                </div>
                <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {recentActivity.map((item) => (
                    <div
                      key={item._id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="text-sm font-semibold text-navy dark:text-white">
                          {item.doctorId?.name || "Doctor"}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.appointmentNo} • {formatDateDDMMYYYY(item.date)} at{" "}
                          {item.timeSlot}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-navy dark:text-slate-200">
                          {formatINR(item.fee)}
                        </span>
                        <StatusBadge status={item.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Appointment Status Summary Chart */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-bold text-navy dark:text-white">
                Appointment Status Summary
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Breakdown across your booking history
              </p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 8, left: -20, bottom: 20 }}
                  >
                    <XAxis
                      dataKey="status"
                      tick={{ fontSize: 10 }}
                      angle={-20}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {chartData.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={BAR_COLORS[entry.status] || "#0F766E"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Available Doctor Recommendations */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-navy dark:text-white">
                Available Specialists Today
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live availability from clinic schedule
              </p>
            </div>
            <Link
              to="/book"
              className="text-xs font-semibold text-primary hover:underline dark:text-mint"
            >
              Browse all doctors
            </Link>
          </div>

          {availableDoctors.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              No doctors are currently marked available.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              {availableDoctors.map((doc) => (
                <div
                  key={doc._id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-xs font-bold text-white dark:bg-primary">
                      {getInitials(doc.name)}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-navy dark:text-white">
                        {doc.name}
                      </p>
                      <p className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <Stethoscope className="h-3 w-3 text-primary dark:text-mint" />
                        {doc.specialization} • {formatINR(doc.consultationFee)}
                      </p>
                    </div>
                  </div>
                  <Link
                    to={`/book?doctorId=${doc._id}`}
                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-800"
                  >
                    Book
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
