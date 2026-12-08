import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import BrandLogo from "../components/BrandLogo";

export default function NotFoundPage() {
  const { isAuthenticated, role } = useAuth();

  const homePath = !isAuthenticated
    ? "/"
    : role === "doctor"
    ? "/doctor"
    : role === "admin"
    ? "/admin"
    : "/dashboard";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F8FA] p-6 text-center dark:bg-slate-950">
      <BrandLogo />
      <div className="mt-8 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-primary dark:bg-teal-950/60 dark:text-mint">
          <Compass className="h-7 w-7" />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-widest text-primary dark:text-mint">
          Error 404
        </p>
        <h1 className="mt-2 text-2xl font-extrabold text-navy dark:text-white">
          Page Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          to={homePath}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to {isAuthenticated ? "Dashboard" : "Login"}
        </Link>
      </div>
    </div>
  );
}
