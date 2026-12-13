import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ACADEMIC_YEARS, useAcademicYear } from "@/lib/academicYear";
import { Calendar, User as UserIcon, LogOut, LogIn, FileText, ShieldCheck, ChevronDown, KeyRound, HelpCircle } from "lucide-react";
import { useAuth } from "@/lib/authStore";
import { ChangePasswordModal } from "./ChangePasswordModal";
import { NotificationBell } from "./NotificationBell";

export function SiteHeader({ children, college }: { children?: React.ReactNode; college?: any }) {
  const [year, setYear] = useAcademicYear();
  const { user, logout } = useAuth();
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  return (
    <>
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
      <header className="sticky top-0 z-40 w-full border-b border-blue-100 bg-white/95 backdrop-blur-md shadow-[0_2px_15px_-3px_rgba(29,78,216,0.06)]">
        {/* Top University Brand Stripe */}
        <div className="h-1 w-full bg-gradient-to-r from-blue-900 via-blue-600 to-sky-400" />
        
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Left: University Logo & Title */}
          <Link to="/" className="group flex items-center gap-3.5 transition">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-white p-1 shadow-sm transition group-hover:border-blue-400 group-hover:shadow-md">
              <img src="/logo.jpg" alt="JNTU GV logo" className="h-full w-full object-contain" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold tracking-wider uppercase text-blue-700">
                  JNTU GURAJADA VIZIANAGARAM
                </span>
                <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-semibold text-blue-700 border border-blue-200/60">
                  Official
                </span>
              </div>
              <div className="text-base font-bold text-slate-900 group-hover:text-blue-700 transition">
                Academic Ledger Portal (ALP)
              </div>
            </div>
          </Link>

          {/* Right: Actions, Year Switcher, and Auth */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {children}

            {/* AICTE EoA quick link */}
            <Link
              to="/eoa"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/80 bg-blue-50/60 px-3 py-1.5 text-xs font-semibold text-blue-800 transition hover:bg-blue-100/70 hover:border-blue-300"
            >
              <FileText className="h-3.5 w-3.5 text-blue-600" />
              <span>AICTE EoA</span>
            </Link>

            <Link
              to="/help"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/80 bg-blue-50/60 px-3 py-1.5 text-xs font-semibold text-blue-800 transition hover:bg-blue-100/70 hover:border-blue-300"
            >
              <HelpCircle className="h-3.5 w-3.5 text-blue-600" />
              <span>Help</span>
            </Link>

            {/* Academic Year Selector Pill */}
            <div className="relative inline-flex items-center rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 shadow-xs transition hover:border-blue-300">
              <Calendar className="h-3.5 w-3.5 text-blue-600 mr-2 shrink-0" />
              <span className="text-[11px] font-semibold text-slate-500 mr-1.5">AY:</span>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="cursor-pointer appearance-none bg-transparent pr-4 text-xs font-bold text-blue-950 outline-none"
              >
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y} className="text-slate-900 bg-white">
                    {y}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 h-3 w-3 text-slate-400" />
            </div>

            {/* Notifications Bell */}
            <NotificationBell />

            <div className="h-5 w-px bg-blue-200/60 mx-0.5 hidden sm:block" />

            {/* User Auth Section */}
            {user ? (
              <div className="flex items-center gap-2">
                {user.id === "superadmin" ? (
                  <Link
                    to="/admin/logs"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-xs hover:bg-blue-50 hover:border-blue-300 transition"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                    <span>Admin Center</span>
                  </Link>
                ) : user.collegeCode ? (
                  <Link
                    to="/college/$code"
                    params={{ code: user.collegeCode }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-xs hover:bg-blue-50 hover:border-blue-300 transition"
                  >
                    <span>My College</span>
                  </Link>
                ) : null}

                <div className="inline-flex items-center gap-2 rounded-lg bg-blue-50 border border-blue-200/80 px-3 py-1.5 text-xs">
                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white font-bold text-[10px]">
                    {user.id === "superadmin" ? "S" : user.id.slice(0, 1).toUpperCase()}
                  </div>
                  <span className="font-bold text-blue-900">
                    {user.id === "superadmin" ? "Super Admin" : `College ${user.id}`}
                  </span>
                </div>

                <button
                  onClick={() => setIsPasswordModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-800 shadow-xs hover:bg-blue-50 hover:text-blue-950 transition cursor-pointer"
                  title="Change Password"
                >
                  <KeyRound className="h-3.5 w-3.5 text-blue-600" />
                  <span className="hidden md:inline">Password</span>
                </button>

                <button
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 shadow-xs hover:bg-blue-50 hover:text-blue-950 transition cursor-pointer"
                  title="Sign out of portal"
                >
                  <LogOut className="h-3.5 w-3.5 text-blue-600" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 transition hover:bg-blue-700 hover:shadow-lg hover:shadow-blue-500/30 active:scale-[0.98]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Portal Login</span>
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

