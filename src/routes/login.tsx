import { createFileRoute, useNavigate, useRouter, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/lib/authStore";
import { pageSeo } from "@/lib/seo";
import { 
  LogIn, 
  AlertCircle, 
  Eye, 
  EyeOff, 
  ShieldCheck, 
  Lock, 
  User, 
  ArrowLeft, 
  GraduationCap, 
  FileText, 
  CheckCircle2,
  HelpCircle,
  X,
  Mail
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";

export const Route = createFileRoute("/login")({
  component: LoginPage,
  head: () => pageSeo({ title: "Sign in | Academic Ledger Portal (ALP) — JNTU-GV", path: "/login", noindex: true }),
});

function LoginPage() {
  const { user, login, forgotPassword } = useAuth();
  const navigate = useNavigate();
  const router = useRouter();

  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Forgot password modal state
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotId, setForgotId] = useState("");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMsg, setForgotMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // If already logged in, redirect back or home
  if (user) {
    navigate({ to: "/", replace: true });
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    if (!id.trim() || !password) {
      setError("Please enter both User ID and Password.");
      return;
    }

    setIsLoading(true);
    try {
      const result = await login(id.trim(), password);
      if (result) {
        if (result.role === "COLLEGE_ADMIN" && result.collegeCode) {
          navigate({ to: "/college/$code", params: { code: result.collegeCode }, replace: true });
        } else {
          router.history.back();
        }
      } else {
        setError("Invalid User ID or Password. Please verify your credentials.");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred during authentication. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotMsg(null);
    if (!forgotId.trim()) {
      setForgotMsg({ type: "error", text: "Please enter your User ID or College Code." });
      return;
    }

    setForgotLoading(true);
    try {
      const res = await forgotPassword(forgotId.trim(), forgotEmail.trim() || undefined);
      setForgotMsg({ type: "success", text: res.message });
      setForgotId("");
      setForgotEmail("");
    } catch (err: any) {
      setForgotMsg({ type: "error", text: err.message || "Unable to register password reset request." });
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <SiteHeader />

      {/* Forgot Password Modal */}
      {showForgotPassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-blue-100 bg-gradient-to-r from-blue-900 to-blue-800 px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-sky-300">
                  <HelpCircle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Recover / Reset Password</h3>
                  <p className="text-xs text-blue-200">Directorate of Academic Audit & Finance</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowForgotPassword(false);
                  setForgotMsg(null);
                }}
                className="rounded-lg p-1.5 text-blue-200 hover:bg-white/10 hover:text-white transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleForgotPasswordSubmit} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Enter your registered User ID or College Code. An official password reset request will be logged directly into the University Audit Trail for administrator verification.
              </p>

              {forgotMsg && (
                <div
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                    forgotMsg.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-900"
                  }`}
                >
                  {forgotMsg.type === "success" ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <span>{forgotMsg.text}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  User ID / College Code *
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-blue-600">
                    <User className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    value={forgotId}
                    onChange={(e) => setForgotId(e.target.value)}
                    placeholder="e.g. JNTUV-021"
                    className="w-full rounded-xl border border-blue-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Registered Contact Email (Optional)
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-blue-600">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="principal@college.edu.in"
                    className="w-full rounded-xl border border-blue-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotPassword(false);
                    setForgotMsg(null);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition cursor-pointer disabled:opacity-70"
                >
                  {forgotLoading ? "Submitting..." : "Submit Reset Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-2xl shadow-blue-900/10 grid md:grid-cols-12">
          
          {/* Left Brand Panel (Desktop) */}
          <div className="md:col-span-5 bg-gradient-to-br from-blue-950 via-blue-900 to-blue-800 p-8 text-white flex flex-col justify-between relative overflow-hidden">
            {/* Ambient background glows */}
            <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-blue-500/20 blur-3xl" />
            <div className="pointer-events-none absolute -left-12 -bottom-12 h-44 w-44 rounded-full bg-sky-400/20 blur-3xl" />

            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white p-1 shadow-md">
                  <img src="/logo.jpg" alt="JNTU GV" className="h-full w-full object-contain" />
                </div>
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-widest text-blue-200">
                    JNTU GURAJADA
                  </div>
                  <div className="text-sm font-bold text-white leading-tight">
                    Vizianagaram
                  </div>
                </div>
              </div>

              <h2 className="text-xl font-bold tracking-tight text-white mb-2">
                Academic Ledger Portal (ALP)
              </h2>
              <p className="text-xs text-blue-100/90 leading-relaxed mb-6">
                Centralized gateway for University Common Services (UCS), Affiliation calculations, and AICTE compliance.
              </p>

              {/* Portal Benefits */}
              <div className="space-y-3 pt-2">
                <div className="flex items-start gap-2.5 rounded-lg bg-white/10 p-2.5 backdrop-blur-xs border border-white/10">
                  <CheckCircle2 className="h-4 w-4 text-sky-300 mt-0.5 shrink-0" />
                  <div className="text-xs">
                    <span className="font-semibold text-white block">Certified Fee Statements</span>
                    <span className="text-blue-200/80 text-[11px]">Instant university PDF & CSV reports</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-lg bg-white/10 p-2.5 backdrop-blur-xs border border-white/10">
                  <CheckCircle2 className="h-4 w-4 text-sky-300 mt-0.5 shrink-0" />
                  <div className="text-xs">
                    <span className="font-semibold text-white block">AICTE EoA Verification</span>
                    <span className="text-blue-200/80 text-[11px]">Direct cross-check against approvals</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-lg bg-white/10 p-2.5 backdrop-blur-xs border border-white/10">
                  <CheckCircle2 className="h-4 w-4 text-sky-300 mt-0.5 shrink-0" />
                  <div className="text-xs">
                    <span className="font-semibold text-white block">Institutional Audit Trail</span>
                    <span className="text-blue-200/80 text-[11px]">Encrypted multi-level change logging</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative z-10 pt-6 border-t border-white/15 flex items-center gap-2 text-[11px] text-blue-200">
              <ShieldCheck className="h-4 w-4 text-sky-300 shrink-0" />
              <span>Official University Secure Authentication</span>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="md:col-span-7 p-6 sm:p-10 flex flex-col justify-between bg-white">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sign In</h1>
                  <p className="mt-1 text-xs text-slate-500">
                    Enter your authorized university or college credentials
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                  <LogIn className="h-5 w-5" />
                </div>
              </div>

              {/* Informational Hint Banner */}
              <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-900 flex items-start gap-2.5">
                <GraduationCap className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <div className="leading-snug">
                  <span className="font-semibold">Sign In Guidelines:</span>
                  <div className="mt-1 text-[11px] text-blue-800">
                    Use <code className="bg-white px-1.5 py-0.5 rounded font-mono font-bold text-blue-900 border border-blue-200">superadmin</code> for university admin, or your assigned <code className="bg-white px-1.5 py-0.5 rounded font-mono font-bold text-blue-900 border border-blue-200">College Code</code> (e.g. JNTUV-021). New here? See <Link to="/help" className="font-semibold underline">Help</Link>.
                  </div>
                </div>
              </div>

              {error && (
                <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-950 animate-shake">
                  <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <p className="font-medium leading-tight">{error}</p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    User ID / College Code
                  </label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-blue-600">
                      <User className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      value={id}
                      onChange={(e) => setId(e.target.value)}
                      className="w-full rounded-xl border border-blue-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                      placeholder="e.g. JNTUV-021"
                      autoFocus
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                      Account Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowForgotPassword(true)}
                      className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-blue-600">
                      <Lock className="h-4 w-4" />
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-blue-200 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-blue-600 transition cursor-pointer"
                      aria-label="Toggle password visibility"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-600/35 active:scale-[0.99] disabled:opacity-70 cursor-pointer"
                >
                  {isLoading ? (
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" />
                      <span>Authenticate & Enter Portal</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <Link to="/" className="inline-flex items-center gap-1.5 text-blue-700 hover:underline font-semibold">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Public Dashboard
              </Link>
              <span>Academic Ledger Portal (ALP) © {new Date().getFullYear()}</span>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}

