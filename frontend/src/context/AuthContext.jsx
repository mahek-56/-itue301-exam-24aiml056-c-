import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { setUnauthorizedHandler } from "../services/api";

const AuthContext = createContext(null);

const STORAGE_KEY = "medislot_auth";

function isTokenExpired(token) {
  if (!token || typeof token !== "string") return true;
  try {
    const payloadBase64 = token.split(".")[1];
    if (!payloadBase64) return true;
    const normalized = payloadBase64.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(normalized));
    if (!payload.exp) return false;
    return Date.now() >= payload.exp * 1000;
  } catch {
    return true;
  }
}

function getInitialAuthState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return { user: null, token: null, role: null };
    }
    const parsed = JSON.parse(stored);
    if (!parsed?.token || isTokenExpired(parsed.token)) {
      localStorage.removeItem(STORAGE_KEY);
      return { user: null, token: null, role: null };
    }
    return {
      user: parsed.user || null,
      token: parsed.token,
      role: parsed.role || parsed.user?.role || null
    };
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return { user: null, token: null, role: null };
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(getInitialAuthState);

  const login = useCallback((userData, authToken) => {
    const nextState = {
      user: userData,
      token: authToken,
      role: userData?.role || null
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    setAuth(nextState);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setAuth({ user: null, token: null, role: null });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      if (window.location.pathname !== "/") {
        window.location.assign("/");
      }
    });
  }, [logout]);

  // Periodically check token expiry while session is active
  useEffect(() => {
    if (!auth.token) return undefined;
    const intervalId = setInterval(() => {
      if (isTokenExpired(auth.token)) {
        logout();
        if (window.location.pathname !== "/") {
          window.location.assign("/");
        }
      }
    }, 30000);
    return () => clearInterval(intervalId);
  }, [auth.token, logout]);

  const value = {
    user: auth.user,
    token: auth.token,
    role: auth.role,
    isAuthenticated: Boolean(auth.token),
    login,
    logout
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
