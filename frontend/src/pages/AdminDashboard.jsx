import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarCheck2,
  CheckCircle2,
  RefreshCw,
  Search,
  Stethoscope,
  Users,
  XCircle
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../components/AppLayout";
import StatusBadge from "../components/StatusBadge";
import LoadingSpinner from "../components/LoadingSpinner";
import EmptyState from "../components/EmptyState";
import { formatDateDDMMYYYY, formatINR } from "../utils/formatters";

const STATUS_COLORS = {
  booked: "#2563EB",
  "checked-in": "#0F766E",
  "in-consultation": "#D97706",
  completed: "#059669",
  cancelled: "#64748B"
};

const VISIT_COLORS = ["#0F766E", "#2DD4BF"];

export default function AdminDashboard() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [visitTypeFilter, setVisitTypeFilter] = useState("All");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/dashboard");
      setDashboard(response.data?.data || null);
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }
      setError(
        err.response?.data?.message || "Unable to load clinic admin metrics."
      );
    } finally {
      setLoading(false);
    }
  }, [logout, navigate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const filteredAppointments = useMemo(() => {
    const list = dashboard?.recentAppointments || [];
    const q = searchQuery.trim().toLowerCase();

    return list.filter((item) => {
      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;
      const matchesType =
        visitTypeFilter === "All" || item.visitType === visitTypeFilter;
      const matchesQuery =
        !q ||
        (item.appointmentNo || "").toLowerCase().includes(q) ||
        (item.patientId?.name || "").toLowerCase().includes(q) ||
        (item.doctorId?.name || "").toLowerCase().includes(q);
      return matchesStatus && matchesType && matchesQuery;
    });
  }, [dashboard, searchQuery, statusFilter, visitTypeFilter]);

  const stats = dashboard?.stats || {};
  const statusData = dashboard?.statusDistribution || [];
  const visitTypeData = (dashboard?.visitTypeDistribution || []).map((item) => ({
    name: item.visitType,
    value: item.count
  }));
  const doctors = dashboard?.doctors || [];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary dark:text-mint">
              Clinic Operations
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-navy dark:text-white">
              Admin Monitoring Dashboard
            </h1>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-navy shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh Data
          </button>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading clinic analytics..." />
        ) : error ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            <p className="text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={loadDashboard}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* 6 KPI Cards */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {[
                {
                  label: "Total Patients",
                  value: stats.totalPatients ?? 0,
                  icon: Users,
                  color: "text-primary dark:text-mint"
                },
                {
                  label: "Total Doctors",
                  value: stats.totalDoctors ?? 0,
                  icon: Stethoscope,
                  color: "text-navy dark:text-slate-200"
                },
                {
                  label: "Available Doctors",
                  value: stats.availableDoctors ?? 0,
                  icon: CheckCircle2,
                  color: "text-emerald-600 dark:text-emerald-400"
                },
                {
                  label: "Total Appointments",
                  value: stats.totalAppointments ?? 0,
                  icon: CalendarCheck2,
                  color: "text-blue-600 dark:text-blue-400"
                },
                {
                  label: "Completed",
                  value: stats.completedAppointments ?? 0,
                  icon: CheckCircle2,
                  color: "text-emerald-600 dark:text-emerald-400"
                },
                {
                  label: "Cancelled",
                  value: stats.cancelledAppointments ?? 0,
                  icon: XCircle,
                  color: "text-slate-500"
                }
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {card.label}
                      </span>
                      <Icon className={`h-4 w-4 ${card.color}`} />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-navy dark:text-white">
                      {card.value}
                    </p>
                  </div>
                );
              })}
            </section>

            {/* Charts */}
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-bold text-navy dark:text-white">
                  Appointment Status Distribution
                </h2>
                {statusData.length === 0 ? (
                  <p className="mt-8 text-center text-sm text-slate-400">
                    No appointments recorded yet.
                  </p>
                ) : (
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={statusData}>
                        <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                          {statusData.map((entry) => (
                            <Cell
                              key={entry.status}
                              fill={STATUS_COLORS[entry.status] || "#0F766E"}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-bold text-navy dark:text-white">
                  Visit-Type Distribution
                </h2>
                {visitTypeData.length === 0 ? (
                  <p className="mt-8 text-center text-sm text-slate-400">
                    No visit data available yet.
                  </p>
                ) : (
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={visitTypeData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={85}
                          paddingAngle={4}
                        >
                          {visitTypeData.map((entry, idx) => (
                            <Cell
                              key={entry.name}
                              fill={VISIT_COLORS[idx % VISIT_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </section>

            {/* Doctor Availability Overview */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-bold text-navy dark:text-white">
                Doctor Availability Overview
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {doctors.map((doc) => (
                  <div
                    key={doc._id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div>
                      <p className="text-sm font-bold text-navy dark:text-white">
                        {doc.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {doc.specialization} • {formatINR(doc.consultationFee)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        doc.isAvailable
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {doc.isAvailable ? "Available" : "Unavailable"}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Recent Appointments Table */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                <h2 className="text-base font-bold text-navy dark:text-white">
                  Recent Clinic Appointments
                </h2>

                <div className="flex flex-wrap gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search #, patient, doctor..."
                      aria-label="Search clinic appointments"
                      className="rounded-xl border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter table by status"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {[
                      "All",
                      "booked",
                      "checked-in",
                      "in-consultation",
                      "completed",
                      "cancelled"
                    ].map((opt) => (
                      <option key={opt} value={opt}>
                        Status: {opt}
                      </option>
                    ))}
                  </select>
                  <select
                    value={visitTypeFilter}
                    onChange={(e) => setVisitTypeFilter(e.target.value)}
                    aria-label="Filter table by visit type"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {["All", "in-person", "video"].map((opt) => (
                      <option key={opt} value={opt}>
                        Visit: {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredAppointments.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="No matching appointments"
                    description="Adjust your filters or wait for patients to book appointments."
                  />
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="py-3 pr-4">Appointment #</th>
                        <th className="py-3 pr-4">Patient</th>
                        <th className="py-3 pr-4">Doctor</th>
                        <th className="py-3 pr-4">Date &amp; Slot</th>
                        <th className="py-3 pr-4">Mode</th>
                        <th className="py-3 pr-4">Fee</th>
                        <th className="py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredAppointments.map((appt) => (
                        <tr key={appt._id}>
                          <td className="py-3 pr-4 font-mono text-xs font-semibold text-navy dark:text-slate-200">
                            {appt.appointmentNo}
                          </td>
                          <td className="py-3 pr-4 font-medium text-navy dark:text-white">
                            {appt.patientId?.name || "Patient"}
                          </td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                            {appt.doctorId?.name || "Doctor"}
                          </td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                            {formatDateDDMMYYYY(appt.date)} • {appt.timeSlot}
                          </td>
                          <td className="py-3 pr-4 capitalize text-slate-600 dark:text-slate-300">
                            {appt.visitType}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-navy dark:text-white">
                            {formatINR(appt.fee)}
                          </td>
                          <td className="py-3">
                            <StatusBadge status={appt.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppLayout>
  );
}
