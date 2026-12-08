import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Printer,
  Search,
  Video,
  ArrowRight,
  ArrowLeft,
  RefreshCw
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import AppLayout from "../components/AppLayout";
import DoctorCard from "../components/DoctorCard";
import BrandLogo from "../components/BrandLogo";
import StatusBadge from "../components/StatusBadge";
import LoadingSpinner from "../components/LoadingSpinner";
import EmptyState from "../components/EmptyState";
import {
  formatDateDDMMYYYY,
  formatDoctorSchedule,
  formatINR,
  getClinicTodayYMD,
  getClinicTomorrowYMD,
  isPastDateIST,
  isSlotExpiredIST
} from "../utils/formatters";

const STEPS = [
  { id: 1, label: "Select Doctor" },
  { id: 2, label: "Date & Time" },
  { id: 3, label: "Visit Type" },
  { id: 4, label: "Confirm" }
];

const EXPIRED_SLOT_WARNING =
  "This time slot has expired. Please select another available slot.";

export default function BookAppointmentPage() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorsError, setDoctorsError] = useState("");

  // Step 1 filters
  const [searchQuery, setSearchQuery] = useState("");
  const [specializationFilter, setSpecializationFilter] = useState("All");
  const [availableOnly, setAvailableOnly] = useState(false);

  // Live clinic clock state (updated every 30s and on tab visibility restore)
  const [currentTime, setCurrentTime] = useState(() => new Date());

  // Controlled booking inputs (do NOT store fee in separate state!)
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState(() => getClinicTodayYMD());
  const [selectedTimeSlot, setSelectedTimeSlot] = useState("");
  const [visitType, setVisitType] = useState("in-person");

  // Step & doctor-specific slot availability state (sourced from backend)
  const [currentStep, setCurrentStep] = useState(1);
  const [doctorSlots, setDoctorSlots] = useState([]);
  const [scheduleDisplay, setScheduleDisplay] = useState("");
  const [doctorAvailabilityActive, setDoctorAvailabilityActive] = useState(true);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotError, setSlotError] = useState("");
  const [slotNotice, setSlotNotice] = useState("");

  // Request sequence ref to prevent stale API responses from overwriting newer selections
  const slotRequestIdRef = useRef(0);

  // Submission & confirmation
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [confirmedAppointment, setConfirmedAppointment] = useState(null);

  const minDate = getClinicTodayYMD(currentTime);
  const tomorrowDate = getClinicTomorrowYMD(currentTime);

  // Derive payable fee during render directly from selectedDoctor and visitType
  const payableFee = selectedDoctor
    ? visitType === "video"
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : 0;

  // Derive slot states dynamically from the selected doctor's backend schedule,
  // active bookings, doctor availability, and current IST time
  const slotStates = useMemo(() => {
    const bookedSet = new Set(bookedSlots);
    return doctorSlots.map((slot) => {
      const isBooked = bookedSet.has(slot);
      const isExpired = !isBooked && isSlotExpiredIST(selectedDate, slot, currentTime);
      const isAvailable = doctorAvailabilityActive && !isBooked && !isExpired;
      return {
        slot,
        isBooked,
        isExpired,
        isAvailable
      };
    });
  }, [doctorSlots, bookedSlots, selectedDate, currentTime, doctorAvailabilityActive]);

  const availableSlotCount = useMemo(
    () => slotStates.filter((item) => item.isAvailable).length,
    [slotStates]
  );

  const hasAvailableSlot = availableSlotCount > 0;

  const isSelectedSlotValid = useMemo(() => {
    if (!selectedDoctor || !doctorAvailabilityActive || !selectedDate || !selectedTimeSlot) {
      return false;
    }
    if (isPastDateIST(selectedDate, currentTime)) return false;
    const match = slotStates.find((item) => item.slot === selectedTimeSlot);
    return Boolean(match && match.isAvailable);
  }, [
    selectedDoctor,
    doctorAvailabilityActive,
    selectedDate,
    selectedTimeSlot,
    currentTime,
    slotStates
  ]);

  const fetchDoctors = useCallback(async () => {
    setLoadingDoctors(true);
    setDoctorsError("");
    try {
      const response = await api.get("/doctors");
      const list = response.data?.data || [];
      setDoctors(list);

      const preselectedId = searchParams.get("doctorId");
      if (preselectedId) {
        const match = list.find((d) => d._id === preselectedId && d.isAvailable);
        if (match) {
          setSelectedDoctor(match);
          setDoctorSlots(Array.isArray(match.availableSlots) ? match.availableSlots : []);
          setScheduleDisplay(formatDoctorSchedule(match));
          setDoctorAvailabilityActive(Boolean(match.isAvailable));
          setCurrentStep(2);
        }
      }
    } catch (err) {
      setDoctorsError(
        err.response?.data?.message ||
          "Unable to load doctors right now. Please try again."
      );
    } finally {
      setLoadingDoctors(false);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const fetchDoctorSlotAvailability = useCallback(async (doctorId, date) => {
    if (!doctorId || !date) return;

    const requestId = ++slotRequestIdRef.current;
    setLoadingSlots(true);
    setSlotError("");

    try {
      const response = await api.get(`/doctors/${doctorId}/slots`, {
        params: { date }
      });

      // Discard stale responses if the patient switched doctor or date while loading
      if (requestId !== slotRequestIdRef.current) return;

      const payload = response.data?.data || {};
      const configuredSlots = Array.isArray(payload.allSlots) ? payload.allSlots : [];
      const occupied = Array.isArray(payload.bookedSlots) ? payload.bookedSlots : [];
      const isDocAvail = payload.isAvailable !== false;

      setDoctorSlots(configuredSlots);
      setScheduleDisplay(payload.scheduleDisplay || "");
      setDoctorAvailabilityActive(isDocAvail);
      setBookedSlots(occupied);
      setSelectedTimeSlot((prev) =>
        !isDocAvail || occupied.includes(prev) || !configuredSlots.includes(prev)
          ? ""
          : prev
      );
    } catch (err) {
      if (requestId !== slotRequestIdRef.current) return;
      setBookedSlots([]);
      setSlotError(
        err.response?.data?.message ||
          "Unable to load slot availability for this doctor."
      );
    } finally {
      if (requestId === slotRequestIdRef.current) {
        setLoadingSlots(false);
      }
    }
  }, []);

  useEffect(() => {
    if (selectedDoctor?._id && selectedDate) {
      fetchDoctorSlotAvailability(selectedDoctor._id, selectedDate);
    }
  }, [selectedDoctor, selectedDate, fetchDoctorSlotAvailability]);

  // Refresh time-slot eligibility every 30 seconds and on browser tab focus
  useEffect(() => {
    const refreshTimeAndSlots = () => {
      const now = new Date();
      setCurrentTime(now);
      if (selectedDoctor?._id && selectedDate && !confirmedAppointment) {
        fetchDoctorSlotAvailability(selectedDoctor._id, selectedDate);
      }
    };

    const intervalId = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshTimeAndSlots();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [selectedDoctor, selectedDate, confirmedAppointment, fetchDoctorSlotAvailability]);

  // Revalidate selected slot whenever time ticks, slots update, or selection changes
  useEffect(() => {
    if (!selectedTimeSlot || confirmedAppointment) return;

    if (
      !doctorAvailabilityActive ||
      !doctorSlots.includes(selectedTimeSlot) ||
      isPastDateIST(selectedDate, currentTime) ||
      isSlotExpiredIST(selectedDate, selectedTimeSlot, currentTime)
    ) {
      const wasExpired =
        isPastDateIST(selectedDate, currentTime) ||
        isSlotExpiredIST(selectedDate, selectedTimeSlot, currentTime);

      setSelectedTimeSlot("");
      if (wasExpired) {
        setSlotNotice(EXPIRED_SLOT_WARNING);
      }
      if (currentStep > 2) {
        setCurrentStep(2);
      }
    }
  }, [
    selectedTimeSlot,
    selectedDate,
    currentTime,
    currentStep,
    confirmedAppointment,
    doctorSlots,
    doctorAvailabilityActive
  ]);

  const validateSelectedSlotNow = useCallback(() => {
    const now = new Date();
    setCurrentTime(now);

    if (!doctorAvailabilityActive) {
      setSelectedTimeSlot("");
      setSlotNotice("This doctor is currently unavailable for appointments.");
      if (currentStep > 2) setCurrentStep(2);
      return false;
    }

    if (
      !selectedDate ||
      !selectedTimeSlot ||
      !doctorSlots.includes(selectedTimeSlot) ||
      isPastDateIST(selectedDate, now) ||
      isSlotExpiredIST(selectedDate, selectedTimeSlot, now)
    ) {
      setSelectedTimeSlot("");
      setSlotNotice(EXPIRED_SLOT_WARNING);
      if (currentStep > 2) {
        setCurrentStep(2);
      }
      return false;
    }

    if (bookedSlots.includes(selectedTimeSlot)) {
      setSelectedTimeSlot("");
      setSlotNotice("This time slot was just booked. Please select another slot.");
      if (currentStep > 2) {
        setCurrentStep(2);
      }
      return false;
    }

    return true;
  }, [
    selectedDate,
    selectedTimeSlot,
    doctorSlots,
    bookedSlots,
    doctorAvailabilityActive,
    currentStep
  ]);

  const specializations = useMemo(() => {
    const unique = Array.from(new Set(doctors.map((d) => d.specialization)));
    return ["All", ...unique];
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    return doctors.filter((doc) => {
      const matchesName = doc.name
        .toLowerCase()
        .includes(searchQuery.trim().toLowerCase());
      const matchesSpec =
        specializationFilter === "All" ||
        doc.specialization === specializationFilter;
      const matchesAvail = !availableOnly || doc.isAvailable;
      return matchesName && matchesSpec && matchesAvail;
    });
  }, [doctors, searchQuery, specializationFilter, availableOnly]);

  const handleSelectDoctor = (doctor) => {
    if (!doctor.isAvailable) return;
    setCurrentTime(new Date());
    setSelectedDoctor(doctor);
    // Reset previous doctor's slots immediately before the fresh API response arrives
    setDoctorSlots(Array.isArray(doctor.availableSlots) ? doctor.availableSlots : []);
    setScheduleDisplay(formatDoctorSchedule(doctor));
    setDoctorAvailabilityActive(Boolean(doctor.isAvailable));
    setBookedSlots([]);
    setSelectedTimeSlot("");
    setSlotError("");
    setSlotNotice("");
    setSubmitError("");
    setCurrentStep(2);
  };

  const handleDateChange = (nextDate) => {
    const now = new Date();
    setCurrentTime(now);
    setBookedSlots([]);
    setSelectedTimeSlot("");
    setSlotError("");
    setSlotNotice("");
    setSubmitError("");

    if (nextDate && isPastDateIST(nextDate, now)) {
      const today = getClinicTodayYMD(now);
      setSelectedDate(today);
      setSlotNotice("Past dates cannot be selected. Showing today's schedule.");
      return;
    }

    setSelectedDate(nextDate);
  };

  const handleCheckTomorrowsSlots = () => {
    const now = new Date();
    setCurrentTime(now);
    const nextDay = getClinicTomorrowYMD(now);
    setBookedSlots([]);
    setSelectedDate(nextDay);
    setSelectedTimeSlot("");
    setSlotError("");
    setSlotNotice("");
    setSubmitError("");
  };

  const handleStepNavigation = (targetStep) => {
    if (targetStep === 1) {
      setCurrentStep(1);
      return;
    }
    if (targetStep === 2 && selectedDoctor) {
      setCurrentTime(new Date());
      setCurrentStep(2);
      return;
    }
    if ((targetStep === 3 || targetStep === 4) && selectedDoctor) {
      if (!validateSelectedSlotNow()) {
        showToast(EXPIRED_SLOT_WARNING, "error");
        return;
      }
      setCurrentStep(targetStep);
    }
  };

  const handleBookingSubmit = async () => {
    if (!selectedDoctor) return;

    if (!validateSelectedSlotNow()) {
      setSubmitError(EXPIRED_SLOT_WARNING);
      showToast(EXPIRED_SLOT_WARNING, "error");
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    try {
      const response = await api.post("/appointments", {
        doctorId: selectedDoctor._id,
        date: selectedDate,
        timeSlot: selectedTimeSlot,
        visitType
      });

      const created = response.data?.data;
      setConfirmedAppointment(created);
      showToast(
        `Appointment ${created?.appointmentNo} booked successfully!`,
        "success"
      );
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
        navigate("/", { replace: true });
        return;
      }
      const message =
        err.response?.data?.message ||
        "Could not complete booking. Please try again.";
      setSubmitError(message);
      showToast(message, "error");
      if (err.response?.status === 409 || err.response?.status === 400) {
        setCurrentTime(new Date());
        fetchDoctorSlotAvailability(selectedDoctor._id, selectedDate);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleBookAnother = () => {
    const now = new Date();
    setCurrentTime(now);
    setConfirmedAppointment(null);
    setSelectedDoctor(null);
    setDoctorSlots([]);
    setScheduleDisplay("");
    setBookedSlots([]);
    setSelectedDate(getClinicTodayYMD(now));
    setSelectedTimeSlot("");
    setSlotError("");
    setSlotNotice("");
    setVisitType("in-person");
    setSubmitError("");
    setCurrentStep(1);
    fetchDoctors();
  };

  if (confirmedAppointment) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-2xl space-y-6">
          <div className="print-card rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
              <BrandLogo />
              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Booking Confirmed
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-navy dark:text-white">
                  {confirmedAppointment.appointmentNo}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/50">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h1 className="text-base font-bold text-emerald-900 dark:text-emerald-200">
                  Your appointment is confirmed
                </h1>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  Please save or print your appointment slip for clinic check-in.
                </p>
              </div>
            </div>

            <dl className="mt-6 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-5 text-sm sm:grid-cols-2 dark:bg-slate-800/60">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Appointment Number
                </dt>
                <dd className="mt-1 font-mono font-bold text-navy dark:text-white">
                  {confirmedAppointment.appointmentNo}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Patient Name
                </dt>
                <dd className="mt-1 font-semibold text-navy dark:text-white">
                  {confirmedAppointment.patientId?.name || user?.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Doctor
                </dt>
                <dd className="mt-1 font-semibold text-navy dark:text-white">
                  {confirmedAppointment.doctorId?.name || selectedDoctor?.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Appointment Date
                </dt>
                <dd className="mt-1 font-semibold text-navy dark:text-white">
                  {formatDateDDMMYYYY(confirmedAppointment.date)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Time Slot
                </dt>
                <dd className="mt-1 font-semibold text-navy dark:text-white">
                  {confirmedAppointment.timeSlot}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Visit Type
                </dt>
                <dd className="mt-1 font-semibold capitalize text-navy dark:text-white">
                  {confirmedAppointment.visitType}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Consultation Fee
                </dt>
                <dd className="mt-1 font-bold text-primary dark:text-mint">
                  {formatINR(confirmedAppointment.fee)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  Status
                </dt>
                <dd className="mt-1">
                  <StatusBadge status={confirmedAppointment.status} />
                </dd>
              </div>
            </dl>

            <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF
              </button>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleBookAnother}
                  className="rounded-xl border border-primary/30 px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-teal-50 dark:border-mint/30 dark:text-mint dark:hover:bg-teal-950/40"
                >
                  Book Another Appointment
                </button>
                <Link
                  to="/my-appointments"
                  className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-800"
                >
                  View My Appointments
                </Link>
              </div>
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  const activeTimingText =
    scheduleDisplay || formatDoctorSchedule(selectedDoctor);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold text-navy dark:text-white">
              Book an Appointment
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Select a specialist, choose an open slot, and confirm your visit.
            </p>
          </div>
          {selectedDoctor && (
            <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-bold text-primary dark:border-teal-800 dark:bg-teal-950/60 dark:text-mint">
              Payable fee: {formatINR(payableFee)}
            </div>
          )}
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
          {STEPS.map((step) => {
            const isActive = currentStep === step.id;
            const isCompleted = currentStep > step.id;
            const canClick =
              step.id === 1 ||
              (step.id === 2 && Boolean(selectedDoctor)) ||
              (step.id === 3 && Boolean(selectedDoctor && isSelectedSlotValid)) ||
              (step.id === 4 && Boolean(selectedDoctor && isSelectedSlotValid));

            return (
              <button
                key={step.id}
                type="button"
                disabled={!canClick}
                onClick={() => canClick && handleStepNavigation(step.id)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-primary text-white"
                    : isCompleted
                    ? "bg-teal-50 text-primary dark:bg-teal-950/50 dark:text-mint"
                    : "text-slate-500 disabled:opacity-50 dark:text-slate-400"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    isActive
                      ? "bg-white text-primary"
                      : isCompleted
                      ? "bg-primary text-white"
                      : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {step.id}
                </span>
                <span>{step.label}</span>
              </button>
            );
          })}
        </div>

        {/* Step 1: Select Doctor */}
        {currentStep === 1 && (
          <section className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="relative md:col-span-2">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search doctor by name..."
                  aria-label="Search doctor by name"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-4 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <select
                  value={specializationFilter}
                  onChange={(e) => setSpecializationFilter(e.target.value)}
                  aria-label="Filter by specialization"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {specializations.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec === "All" ? "All Specializations" : spec}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-navy dark:border-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
                Available doctors only
              </label>
            </div>

            {loadingDoctors ? (
              <LoadingSpinner label="Loading clinic doctors..." />
            ) : doctorsError ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
                <span>{doctorsError}</span>
                <button
                  type="button"
                  onClick={fetchDoctors}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </button>
              </div>
            ) : filteredDoctors.length === 0 ? (
              <EmptyState
                title="No matching doctors"
                description="Try clearing your search or specialization filter."
                actionLabel="Reset Doctor Filters"
                onAction={() => {
                  setSearchQuery("");
                  setSpecializationFilter("All");
                  setAvailableOnly(false);
                }}
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredDoctors.map((doc) => (
                  <DoctorCard
                    key={doc._id}
                    doctor={doc}
                    selected={selectedDoctor?._id === doc._id}
                    onSelect={handleSelectDoctor}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Step 2: Select Date and Time */}
        {currentStep === 2 && selectedDoctor && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-navy dark:text-white">
                  Choose Date &amp; Time Slot
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Booking with{" "}
                  <span className="font-semibold text-navy dark:text-slate-200">
                    {selectedDoctor.name}
                  </span>{" "}
                  ({selectedDoctor.specialization}) • Consultation timings:{" "}
                  <span className="font-semibold text-primary dark:text-mint">
                    {activeTimingText}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="text-xs font-semibold text-primary hover:underline dark:text-mint"
              >
                Change Doctor
              </button>
            </div>

            {slotNotice && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{slotNotice}</span>
              </div>
            )}

            {slotError && (
              <div
                role="alert"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
              >
                <span>{slotError}</span>
                <button
                  type="button"
                  onClick={() =>
                    fetchDoctorSlotAvailability(selectedDoctor._id, selectedDate)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </button>
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div>
                <label
                  htmlFor="appointment-date"
                  className="block text-sm font-semibold text-navy dark:text-slate-200"
                >
                  Appointment Date
                </label>
                <div className="relative mt-2">
                  <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="appointment-date"
                    type="date"
                    min={minDate}
                    value={selectedDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-navy outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Selected: {formatDateDDMMYYYY(selectedDate)} (IST)
                </p>
              </div>

              <div className="lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-navy dark:text-slate-200">
                    Doctor-Specific Time Slots
                  </span>
                  <div className="flex items-center gap-2">
                    {!loadingSlots && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          availableSlotCount > 0
                            ? "bg-teal-50 text-primary dark:bg-teal-950/60 dark:text-mint"
                            : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                        }`}
                      >
                        {availableSlotCount} of {slotStates.length} slots available
                      </span>
                    )}
                    {loadingSlots && (
                      <span className="text-xs text-slate-500">
                        Checking slot availability...
                      </span>
                    )}
                  </div>
                </div>

                {!doctorAvailabilityActive && !loadingSlots ? (
                  <div
                    role="alert"
                    className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                  >
                    {selectedDoctor.name} is currently unavailable for appointments. Please select another doctor.
                  </div>
                ) : (
                  <>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {slotStates.map(({ slot, isBooked, isExpired }) => {
                        const isSelected =
                          !isBooked && !isExpired && selectedTimeSlot === slot;
                        const isDisabled = isBooked || isExpired || loadingSlots;

                        const stateClasses = isBooked
                          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-500"
                          : isExpired
                          ? "cursor-not-allowed border-slate-200 bg-slate-100/80 text-slate-400 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-500"
                          : isSelected
                          ? "border-primary bg-primary text-white shadow-sm"
                          : "border-slate-200 bg-white text-navy hover:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:border-mint";

                        const stateLabel = isBooked
                          ? "Booked"
                          : isExpired
                          ? "Expired"
                          : isSelected
                          ? "Selected"
                          : "Open";

                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => {
                              if (isDisabled) return;
                              setSlotNotice("");
                              setSelectedTimeSlot(slot);
                            }}
                            className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-sm font-semibold transition-all ${stateClasses}`}
                          >
                            <span className="flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5" />
                              {slot}
                            </span>
                            <span className="mt-0.5 text-[10px] font-medium opacity-80">
                              {stateLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {!loadingSlots && !hasAvailableSlot && (
                      <div
                        role="status"
                        className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center dark:border-slate-700 dark:bg-slate-800/60"
                      >
                        <div className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300">
                          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-mint" />
                          <span>
                            {selectedDate === minDate
                              ? "No appointment slots are available for this doctor today. Please select another date."
                              : "No appointment slots are available for this doctor on the selected date. Please select another date."}
                          </span>
                        </div>
                        {selectedDate !== tomorrowDate && (
                          <button
                            type="button"
                            onClick={handleCheckTomorrowsSlots}
                            className="shrink-0 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary-800"
                          >
                            Check Tomorrow&apos;s Slots
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                disabled={!isSelectedSlotValid}
                onClick={() => handleStepNavigation(3)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue to Visit Type
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {/* Step 3: Select Visit Type */}
        {currentStep === 3 && selectedDoctor && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-navy dark:text-white">
              Select Consultation Mode
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Video consultations include a 20% digital consultation discount.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <button
                type="button"
                onClick={() => setVisitType("in-person")}
                className={`flex items-start gap-4 rounded-2xl border p-5 text-left transition-all ${
                  visitType === "in-person"
                    ? "border-primary bg-teal-50/50 ring-2 ring-primary/20 dark:border-mint dark:bg-teal-950/30"
                    : "border-slate-200 hover:border-slate-300 dark:border-slate-700"
                }`}
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-white dark:bg-primary">
                  <MapPin className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-navy dark:text-white">
                      In-person consultation
                    </h3>
                    <span className="font-bold text-navy dark:text-white">
                      {formatINR(selectedDoctor.consultationFee)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Visit the clinic directly for a physical check-up with{" "}
                    {selectedDoctor.name}.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setVisitType("video")}
                className={`flex items-start gap-4 rounded-2xl border p-5 text-left transition-all ${
                  visitType === "video"
                    ? "border-primary bg-teal-50/50 ring-2 ring-primary/20 dark:border-mint dark:bg-teal-950/30"
                    : "border-slate-200 hover:border-slate-300 dark:border-slate-700"
                }`}
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
                  <Video className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-navy dark:text-white">
                      Video consultation
                    </h3>
                    <span className="font-bold text-primary dark:text-mint">
                      {formatINR(Math.round(selectedDoctor.consultationFee * 0.8))}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Remote consultation at 80% of the standard specialist fee.
                  </p>
                </div>
              </button>
            </div>

            <div className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-sm font-bold text-navy dark:bg-slate-800/70 dark:text-white">
              Payable fee: {formatINR(payableFee)}
            </div>

            <div className="mt-6 flex justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleStepNavigation(2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                onClick={() => handleStepNavigation(4)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-800"
              >
                Review Booking Summary
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}

        {/* Step 4: Booking Summary */}
        {currentStep === 4 && selectedDoctor && (
          <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-navy dark:text-white">
              Booking Summary
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Verify all details before confirming your appointment slot.
            </p>

            {submitError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
              >
                {submitError}
              </div>
            )}

            <dl className="mt-5 space-y-3 rounded-xl bg-slate-50 p-5 text-sm dark:bg-slate-800/60">
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Selected Doctor</dt>
                <dd className="font-semibold text-navy dark:text-white">
                  {selectedDoctor.name}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Specialization</dt>
                <dd className="font-medium text-navy dark:text-white">
                  {selectedDoctor.specialization}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Appointment Date</dt>
                <dd className="font-medium text-navy dark:text-white">
                  {formatDateDDMMYYYY(selectedDate)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Time Slot</dt>
                <dd className="font-medium text-navy dark:text-white">
                  {selectedTimeSlot}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Visit Type</dt>
                <dd className="font-medium capitalize text-navy dark:text-white">
                  {visitType}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">
                  Standard Consultation Fee
                </dt>
                <dd className="font-medium text-navy dark:text-white">
                  {formatINR(selectedDoctor.consultationFee)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold dark:border-slate-700">
                <dt className="text-navy dark:text-white">Final Payable Fee</dt>
                <dd className="text-primary dark:text-mint">
                  Payable fee: {formatINR(payableFee)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex justify-between">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setCurrentStep(3)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleBookingSubmit}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? "Confirming Booking..." : "Confirm Appointment"}
              </button>
            </div>
          </section>
        )}
      </div>
    </AppLayout>
  );
}
