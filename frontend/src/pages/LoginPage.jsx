import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  CalendarCheck2,
  Clock,
  Moon,
  Sun
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useTheme } from "../context/ThemeContext";
import BrandLogo from "../components/BrandLogo";

function getRoleHome(role) {
  if (role === "doctor") return "/doctor";
  if (role === "admin") return "/admin";
  return "/dashboard";
}

export default function LoginPage() {
  const { isAuthenticated, role, login } = useAuth();
  const { showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated && role) {
      navigate(getRoleHome(role), { replace: true });
    }
  }, [isAuthenticated, role, navigate]);

  const validate = () => {
    const errors = {};
    if (!email.trim()) {
      errors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Please enter a valid email address.";
    }

    if (!password) {
      errors.password = "Password is required.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");

    if (!validate()) return;

    setSubmitting(true);
    try {
      const response = await api.post("/auth/login", {
        email: email.trim().toLowerCase(),
        password
      });

      const { token, user } = response.data;
      login(user, token);
      showToast(`Welcome back, ${user.name}!`, "success");
      navigate(getRoleHome(user.role), { replace: true });
    } catch (err) {
      const message =
        err.response?.data?.message ||
        "Unable to sign in. Please check your credentials and try again.";
      setServerError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F6F8FA] dark:bg-slate-950">
      {/* Left Split Branding & Healthcare Illustration Panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-navy p-12 text-white lg:flex">
        <div className="relative z-10 flex items-center justify-between">
          <BrandLogo lightText />
        </div>

        <div className="relative z-10 my-auto max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-mint">
            <ShieldCheck className="h-3.5 w-3.5" />
            Smart Multi-Speciality Clinic Platform
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight">
            Seamless Clinic Scheduling for Patients &amp; Doctors
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Book verified specialist consultations, track real-time visit status
            from check-in to completion, and eliminate double-booked slots with
            database-enforced slot integrity.
          </p>

          {/* Custom Healthcare Illustration */}
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
            <svg
              viewBox="0 0 360 150"
              className="w-full"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="8"
                y="12"
                width="160"
                height="126"
                rx="16"
                fill="#0F766E"
                fillOpacity="0.28"
                stroke="#2DD4BF"
                strokeOpacity="0.45"
              />
              <rect x="26" y="30" width="52" height="10" rx="5" fill="#2DD4BF" />
              <rect
                x="26"
                y="52"
                width="120"
                height="14"
                rx="6"
                fill="#FFFFFF"
                fillOpacity="0.18"
              />
              <rect
                x="26"
                y="74"
                width="100"
                height="14"
                rx="6"
                fill="#FFFFFF"
                fillOpacity="0.14"
              />
              <circle cx="44" cy="110" r="12" fill="#2DD4BF" />
              <path
                d="M39 110l3.5 3.5 6.5-7"
                stroke="#14283F"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect
                x="66"
                y="104"
                width="74"
                height="12"
                rx="6"
                fill="#FFFFFF"
                fillOpacity="0.3"
              />

              {/* Heartbeat & Medical Cross */}
              <rect
                x="192"
                y="12"
                width="160"
                height="126"
                rx="16"
                fill="#FFFFFF"
                fillOpacity="0.06"
                stroke="#FFFFFF"
                strokeOpacity="0.14"
              />
              <circle
                cx="272"
                cy="56"
                r="24"
                fill="#0F766E"
                stroke="#2DD4BF"
                strokeWidth="2"
              />
              <path
                d="M272 45v22M261 56h22"
                stroke="#FFFFFF"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d="M212 108h24l8-14 10 24 10-18 8 8h58"
                stroke="#2DD4BF"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-200">
              <div className="flex items-center gap-2">
                <CalendarCheck2 className="h-4 w-4 text-mint" />
                <span>8 Daily Clinic Slots</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-mint" />
                <span>Live Status Tracking</span>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          MediSlot — Your Health, Your Time
        </p>
      </div>

      {/* Right Split Login Form */}
      <div className="flex flex-1 flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandLogo />
          </div>
          <div className="ml-auto">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div className="mx-auto my-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div>
            <h2 className="text-2xl font-extrabold text-navy dark:text-white">
              Sign in to MediSlot
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              Enter your registered email and password to access your portal.
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="login-email"
                className="block text-sm font-semibold text-navy dark:text-slate-200"
              >
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-navy outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-navy dark:text-slate-200"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-sm text-navy outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            New to MediSlot?{" "}
            <Link
              to="/register"
              className="font-semibold text-primary hover:underline dark:text-mint"
            >
              Create a patient account
            </Link>
          </p>
        </div>

        <div className="text-center text-xs text-slate-400">
          Multi-Speciality Clinic Appointment System
        </div>
      </div>
    </div>
  );
}
