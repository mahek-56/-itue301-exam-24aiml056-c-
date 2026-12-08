import { NavLink } from "react-router-dom";
import {
  CalendarPlus,
  ClipboardList,
  LayoutDashboard,
  ShieldCheck,
  Stethoscope,
  ChevronLeft,
  ChevronRight,
  X
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import BrandLogo from "./BrandLogo";

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile
}) {
  const { role } = useAuth();

  const items =
    role === "patient"
      ? [
          { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
          { to: "/book", label: "Book Appointment", icon: CalendarPlus },
          { to: "/my-appointments", label: "My Appointments", icon: ClipboardList }
        ]
      : role === "doctor"
      ? [{ to: "/doctor", label: "Doctor Panel", icon: Stethoscope }]
      : role === "admin"
      ? [{ to: "/admin", label: "Admin Dashboard", icon: ShieldCheck }]
      : [];

  const renderLinks = (isMobile = false) => (
    <nav className="mt-6 flex flex-1 flex-col gap-1.5 px-3">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={isMobile ? onCloseMobile : undefined}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                isActive
                  ? "bg-primary text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-navy dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              } ${!isMobile && collapsed ? "justify-center px-2" : ""}`
            }
          >
            <Icon className="h-5 w-5 shrink-0" />
            {(isMobile || !collapsed) && <span>{item.label}</span>}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`no-print hidden shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:flex dark:border-slate-800 dark:bg-slate-900 ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <BrandLogo compact={collapsed} />
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>
        {renderLinks(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white shadow-xl dark:bg-slate-900">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
              <BrandLogo />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderLinks(true)}
          </aside>
        </div>
      )}
    </>
  );
}
