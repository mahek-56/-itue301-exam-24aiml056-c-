import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children, allowedRoles }) {
  const { token, role } = useAuth();
  const location = useLocation();

  if (!token) {
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    // Mandatory exam rule: non-doctor users attempting to access /doctor
    // must be redirected to /my-appointments.
    if (location.pathname === "/doctor") {
      return <Navigate to="/my-appointments" replace />;
    }

    if (role === "doctor") {
      return <Navigate to="/doctor" replace />;
    }
    if (role === "admin") {
      return <Navigate to="/admin" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
