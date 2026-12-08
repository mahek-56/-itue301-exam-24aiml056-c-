import { NavLink, useNavigate } from "react-router-dom";
import { LogOut, Menu, Moon, Sun, UserCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import BrandLogo from "./BrandLogo";

export default function NavBar({ onOpenMobileMenu }) {
  const { user, role, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  const navLinks =
    role === "patient"
      ? [
          { to: "/dashboard", label: "Dashboard" },
          { to: "/book", label: "Book Appointment" },
          { to: "/my-appointments", label: "My Appointments" }
        ]
      : role === "doctor"
      ? [{ to: "/doctor", label: "Doctor Panel" }]
      : role === "admin"
      ? [{ to: "/admin", label: "Admin Dashboard" }]
      : [];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="flex h-16 items-center justify-between px-4 lg:px-6">
        <div className="flex items-center gap-3">
          {typeof onOpenMobileMenu === "function" && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <div className="lg:hidden">
            <BrandLogo />
          </div>
          <nav className="hidden items-center gap-1 md:flex lg:hidden">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-teal-50 text-primary dark:bg-teal-950/60 dark:text-mint"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden lg:block">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              MediSlot Healthcare Platform
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            className="rounded-xl border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {user && (
            <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 sm:flex dark:border-slate-700 dark:bg-slate-800/70">
              <UserCircle2 className="h-4 w-4 text-primary dark:text-mint" />
              <span className="max-w-[140px] truncate text-xs font-semibold text-navy dark:text-white">
                {user.name}
              </span>
              <span className="rounded-md bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary dark:bg-teal-950 dark:text-mint">
                {role}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
