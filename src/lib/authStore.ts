import { useState, useEffect } from "react";
import {
  loginServer,
  logoutServer,
  getCurrentUserServer,
  changePasswordServer,
  forgotPasswordRequestServer,
  getCollegeAccountsListServer,
  type Role,
  type SessionUser,
} from "./auth";
import { getColleges } from "./collegeStore";

export type { Role, SessionUser };

export type User = {
  id: string; // "superadmin" or college code (e.g. "02")
  role: Role;
  name: string; // "Super Admin" or college name
  collegeCode?: string; // only for COLLEGE_ADMIN
  email?: string;
  mustChangePassword?: boolean;
};

const SESSION_KEY = "jntugv-session";
const ADMIN_EMAIL_KEY = "jntugv-admin-email";

// Fallback synchronous cache in localStorage for instant hydration before server roundtrip
export function getCachedUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(SESSION_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return null;
}

export async function login(id: string, pass: string): Promise<User | null> {
  try {
    const result = await loginServer({ data: { username: id, password: pass } });
    if (result) {
      const user: User = {
        id: result.id,
        role: result.role,
        name: result.name,
        collegeCode: result.collegeCode,
        email: result.email,
        mustChangePassword: result.mustChangePassword,
      };
      if (typeof window !== "undefined") {
        localStorage.setItem(SESSION_KEY, JSON.stringify(user));
        window.dispatchEvent(new Event("auth-change"));
      }
      return user;
    }
  } catch (err: any) {
    console.error("Login failed:", err);
    throw new Error(err.message || "Invalid User ID or Password.");
  }
  return null;
}

export async function logout(): Promise<void> {
  try {
    await logoutServer();
  } catch (err) {
    console.error("Logout server error:", err);
  } finally {
    if (typeof window !== "undefined") {
      localStorage.removeItem(SESSION_KEY);
      window.dispatchEvent(new Event("auth-change"));
    }
  }
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
  const res = await changePasswordServer({ data: { currentPassword, newPassword } });
  const cached = getCachedUser();
  if (cached?.mustChangePassword && typeof window !== "undefined") {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...cached, mustChangePassword: false }));
    window.dispatchEvent(new Event("auth-change")); // unblocks the UI and reloads route data
  }
  return res;
}

export async function forgotPassword(username: string, email?: string): Promise<{ success: boolean; message: string }> {
  return await forgotPasswordRequestServer({ data: { username, email } });
}

export async function getCollegeCredentialsList() {
  return await getCollegeAccountsListServer();
}

export function getCurrentUser(): User | null {
  return getCachedUser();
}

export function getSuperAdminEmail(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(ADMIN_EMAIL_KEY) || "";
}

export function setSuperAdminEmail(email: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(ADMIN_EMAIL_KEY, email);
  window.dispatchEvent(new Event("admin-email-change"));
}

// Hook for React components to listen to auth changes with server cookie sync
export function useAuth() {
  const [user, setUser] = useState<User | null>(getCachedUser());
  const [isHydrated, setIsHydrated] = useState(false);
  const [adminEmail, setAdminEmailState] = useState("");

  useEffect(() => {
    // 1. Initial cached sync
    const cached = getCachedUser();
    setUser(cached);
    setAdminEmailState(getSuperAdminEmail());
    setIsHydrated(true);

    // 2. Server cookie validation in background to ensure session freshness
    getCurrentUserServer()
      .then((serverUser) => {
        if (serverUser) {
          const u: User = {
            id: serverUser.id,
            role: serverUser.role,
            name: serverUser.name,
            collegeCode: serverUser.collegeCode,
            email: serverUser.email,
            mustChangePassword: serverUser.mustChangePassword,
          };
          setUser(u);
          localStorage.setItem(SESSION_KEY, JSON.stringify(u));
        } else {
          // If server cookie has expired or was cleared, clear client state
          if (cached) {
            localStorage.removeItem(SESSION_KEY);
            setUser(null);
          }
        }
      })
      .catch(() => {});

    const handleAuthChange = () => {
      setUser(getCachedUser());
    };
    const handleEmailChange = () => {
      setAdminEmailState(getSuperAdminEmail());
    };

    window.addEventListener("auth-change", handleAuthChange);
    window.addEventListener("admin-email-change", handleEmailChange);
    return () => {
      window.removeEventListener("auth-change", handleAuthChange);
      window.removeEventListener("admin-email-change", handleEmailChange);
    };
  }, []);

  return {
    user,
    login,
    logout,
    changePassword,
    forgotPassword,
    isHydrated,
    adminEmail,
    setAdminEmail: setSuperAdminEmail,
  };
}
