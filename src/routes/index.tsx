import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { 
  GraduationCap, 
  FlaskConical, 
  Download, 
  Mail, 
  Settings2, 
  ExternalLink, 
  X, 
  ShieldCheck, 
  Search, 
  Building2, 
  FileCheck2, 
  Calculator, 
  Layers, 
  ArrowRight, 
  Clock, 
  CheckCircle2, 
  HelpCircle,
  Users
} from "lucide-react";
import { BulkExcelImportModal } from "@/components/BulkExcelImportModal";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth, getCollegeCredentialsList } from "@/lib/authStore";
import { pageSeo } from "@/lib/seo";
import { getColleges, getAuditLogs, updateCollegeServer, type College } from "@/lib/collegeStore";
import { createNotificationServer } from "@/lib/notifications.server";
import { sendBrowserNotification } from "@/lib/browserNotifications";
import { toast } from "sonner";
import { useState, useEffect, useMemo } from "react";
import { format } from "date-fns";
import { useAcademicYear } from "@/lib/academicYear";
import { exportCollegePdf } from "@/lib/exportPdf";
import { filterFeesByYear } from "@/lib/academicYearFilter";
import { PortalLoader } from "@/components/PortalLoader";

export const Route = createFileRoute("/")(({
  staleTime: 5 * 60 * 1000,
  pendingComponent: () => <PortalLoader message="Loading Academic Ledger Portal (ALP)..." />,
  loader: async () => await getColleges(),
  // The hero <img fetchPriority="high"> is preloaded automatically by React during SSR.
  head: () =>
    pageSeo({
      title: "JNTUGV Academic Ledger Portal (ALP) | JNTU-GV Affiliated Colleges, Intake & Fees",
      path: "/",
    }),
  component: Home,
} as any));

// ─── Admin Email Setup Modal ────────────────────────────────────────────────
function AdminEmailSetup({ onClose }: { onClose: () => void }) {
  const { adminEmail, setAdminEmail } = useAuth();
  const [draft, setDraft] = useState(adminEmail);

  const save = () => {
    setAdminEmail(draft.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-blue-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-blue-100 bg-white shadow-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-blue-900 font-bold text-lg">
            <Mail className="h-5 w-5 text-blue-600" />
            <h3>University Sender Email</h3>
          </div>
          <button 
            onClick={onClose} 
            className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-900 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-xs text-slate-600 mb-4 leading-relaxed">
          Configure your authorized university Gmail address. When sending fee payment reminders, Gmail will compose messages with pre-formatted demand notices directly from this account.
        </p>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
            Admin Gmail Address
          </label>
          <input
            type="email"
            className="w-full rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            placeholder="registrar@jntugv.edu.in or your-email@gmail.com"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            autoFocus
          />
        </div>
        <div className="mt-6 flex justify-end gap-2.5">
          <button 
            onClick={onClose} 
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={!draft.trim()}
            className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700 disabled:opacity-50"
          >
            Save Address
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── College Email Edit Modal ────────────────────────────────────────────────
function CollegeEmailModal({ college, onClose, onSaved }: { college: any; onClose: () => void; onSaved: (email: string) => void }) {
  const [draft, setDraft] = useState(college.email || "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await updateCollegeServer({ data: { code: college.code, patch: { email: draft.trim() } } });
      onSaved(draft.trim());
      onClose();
    } catch (err: any) {
      toast.error("Email was not saved.", { description: err?.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-blue-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-blue-100 bg-white shadow-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
              Update Contact
            </span>
            <h3 className="text-lg font-bold text-slate-900">
              {college.name}
            </h3>
          </div>
          <button 
            onClick={onClose} 
            className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-blue-900 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-xs text-slate-600 mb-4 leading-relaxed">
          Provide the official email for this institution (e.g. Principal or Accounts Office). Fee reminder notices and generated PDF challans will be addressed here.
        </p>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
            College Official Email
          </label>
          <input
            type="email"
            className="w-full rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            placeholder="principal@college.edu.in"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            autoFocus
          />
        </div>
        <div className="mt-6 flex justify-end gap-2.5">
          <button 
            onClick={onClose} 
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={!draft.trim() || saving}
            className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Email"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Pending Dues Section (Super Admin) ──────────────────────────────────────
function CollegeDues() {
  const loadedColleges = Route.useLoaderData() as College[];
  const [year] = useAcademicYear();
  const { adminEmail } = useAuth();
  const [showAdminEmailSetup, setShowAdminEmailSetup] = useState(false);
  const [collegeEmailModal, setCollegeEmailModal] = useState<any | null>(null);
  const [localEmails, setLocalEmails] = useState<Record<string, string>>({});

  const collegesWithDues = loadedColleges.map(college => {
    const yearFees = filterFeesByYear(college.fees ?? [], year).filter(
      (f) => f.category === "ALL" || f.category === college.type
    );
    const totalDue = yearFees.reduce((sum, f) => sum + (f.totalDue || 0), 0);
    return { ...college, totalDue };
  }).filter(c => c.totalDue > 0).sort((a, b) => b.totalDue - a.totalDue);

  const totalOutstanding = collegesWithDues.reduce((sum, c) => sum + c.totalDue, 0);

  const handleRemind = async (college: any) => {
    const recipientEmail = localEmails[college.code] ?? college.email;

    if (!recipientEmail) {
      setCollegeEmailModal(college);
      return;
    }

    if (!adminEmail) {
      setShowAdminEmailSetup(true);
      return;
    }

    try {
      await exportCollegePdf(college, year);
    } catch (err) {
      console.error("Failed to export PDF", err);
    }

    const subject = encodeURIComponent(
      `URGENT: Pending University Fee Dues - ${college.name} (${year})`
    );
    const bodyText =
`Dear Principal / Management,
${college.name} (${college.code}),

This is an official notice regarding outstanding university fees for Academic Year ${year}.

Current Outstanding Dues: Rs. ${college.totalDue.toLocaleString("en-IN")}

Please find the detailed certified fee summary attached (downloaded to your computer). You are requested to clear these dues at the earliest.

Sincerely,
Super Admin / Directorate of Academic Audit,
Jawaharlal Nehru Technological University Gurajada Vizianagaram`;

    const body = encodeURIComponent(bodyText);
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(recipientEmail)}&su=${subject}&body=${body}`;

    // Register fee demand alert in PostgreSQL notifications table & trigger desktop browser alert
    try {
      await createNotificationServer({
        data: {
          collegeCode: college.code,
          title: `Fee Demand Notice: AY ${year}`,
          message: `Outstanding fee dues of ₹${college.totalDue.toLocaleString("en-IN")} pending under University Common Services for ${college.name}. Please inspect certified fee ledger.`,
          category: "FEE_DEMAND",
          link: `/college/${college.code}`,
        },
      });

      sendBrowserNotification(`Fee Demand Alert: ${college.name}`, {
        body: `Demand notice for ₹${college.totalDue.toLocaleString("en-IN")} (${year}) registered in portal.`,
        url: `/college/${college.code}`,
      });

      toast.success(`Demand notice & browser alert issued for ${college.name}`);
    } catch (err) {
      console.error("Failed to register database notification:", err);
    }

    setTimeout(() => {
      window.open(gmailUrl, "_blank");
    }, 500);
  };

  return (
    <>
      {showAdminEmailSetup && <AdminEmailSetup onClose={() => setShowAdminEmailSetup(false)} />}
      {collegeEmailModal && (
        <CollegeEmailModal
          college={collegeEmailModal}
          onClose={() => setCollegeEmailModal(null)}
          onSaved={(email) => {
            setLocalEmails(prev => ({ ...prev, [collegeEmailModal.code]: email }));
            setCollegeEmailModal(null);
          }}
        />
      )}

      <div className="mt-14 rounded-2xl border border-blue-100 bg-white p-6 sm:p-8 shadow-xl shadow-blue-900/5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-blue-100 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 rounded-full bg-blue-600 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                Institutional Financial Ledger
              </span>
            </div>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Pending University Dues ({year})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Total Outstanding: <span className="font-bold text-blue-700 font-mono text-sm">₹{totalOutstanding.toLocaleString("en-IN")}</span> across {collegesWithDues.length} colleges
            </p>
          </div>

          <button
            onClick={() => setShowAdminEmailSetup(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 transition hover:bg-blue-100 hover:border-blue-300"
          >
            <Settings2 className="h-4 w-4 text-blue-600" />
            <span>{adminEmail ? `Sending as: ${adminEmail}` : "Configure Admin Gmail"}</span>
          </button>
        </div>

        {!adminEmail && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-blue-600 shrink-0" />
              <span>Configure your Gmail address to enable 1-click demand letter generation with pre-filled recipients.</span>
            </div>
            <button 
              onClick={() => setShowAdminEmailSetup(true)} 
              className="font-bold text-blue-700 underline shrink-0 hover:text-blue-900"
            >
              Set now
            </button>
          </div>
        )}

        {collegesWithDues.length === 0 ? (
          <div className="my-6 rounded-xl border border-dashed border-blue-200 bg-blue-50/30 p-10 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-blue-600 mb-2" />
            <h4 className="font-bold text-slate-800 text-sm">All Dues Settled</h4>
            <p className="text-xs text-slate-500 mt-1">No outstanding fee dues recorded for academic year {year}.</p>
          </div>
        ) : (
          <div className="mt-6 divide-y divide-blue-50">
            {collegesWithDues.map(college => {
              const recipientEmail = localEmails[college.code] ?? college.email;
              return (
                <div
                  key={college.code}
                  className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition hover:bg-blue-50/40 rounded-xl px-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <Link 
                        to="/college/$code" 
                        params={{ code: college.code }}
                        className="font-bold text-base text-slate-900 hover:text-blue-600 transition"
                      >
                        {college.name}
                      </Link>
                      <span className="rounded-md bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800 font-mono">
                        {college.code}
                      </span>
                      <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {college.district}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs mt-1">
                      <span className="font-bold text-blue-700 font-mono text-sm">
                        ₹{college.totalDue.toLocaleString("en-IN")} Due
                      </span>
                      <span className="text-slate-300">•</span>
                      <div className="flex items-center gap-1.5">
                        {recipientEmail ? (
                          <span className="text-slate-500">
                            To: <span className="font-medium text-slate-800">{recipientEmail}</span>
                          </span>
                        ) : (
                          <span className="text-blue-600 font-medium">⚠️ No email registered</span>
                        )}
                        <button
                          onClick={() => setCollegeEmailModal(college)}
                          className="text-blue-600 font-semibold hover:underline ml-1"
                        >
                          {recipientEmail ? "Edit" : "Set email"}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      to="/college/$code"
                      params={{ code: college.code }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-50 transition"
                    >
                      View Details
                    </Link>
                    <button
                      onClick={() => handleRemind(college)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition"
                      title={recipientEmail ? `Exports PDF & opens prefilled Gmail to ${recipientEmail}` : "Set college email first"}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Remind Notice
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

// ─── Recent Audit Logs Section ────────────────────────────────────────────────
function RecentLogs() {
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    getAuditLogs().then(allLogs => {
      setLogs(allLogs.slice(0, 5));
    });
  }, []);

  return (
    <div className="mt-12 rounded-2xl border border-blue-100 bg-white p-6 sm:p-8 shadow-xl shadow-blue-900/5">
      <div className="flex items-center justify-between border-b border-blue-100 pb-4 mb-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
            Governance & Compliance
          </span>
          <h2 className="text-lg font-bold text-slate-900">Recent Audit Ledger</h2>
        </div>
        <Link 
          to="/admin/logs" 
          className="text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1"
        >
          View all logs <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-blue-200 p-8 text-center text-xs text-slate-500">
          No recent audit logs available.
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map(log => (
            <div 
              key={log.id} 
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-blue-100/80 bg-blue-50/30 p-3.5 transition hover:bg-blue-50/70"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="font-bold text-sm text-slate-900">
                    {log.collegeName || log.collegeCode}
                  </span>
                  {log.academicYear && (
                    <span className="rounded-md bg-white border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-900">
                      AY {log.academicYear}
                    </span>
                  )}
                  <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                    By {log.userName || log.userId}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{log.commitMessage}</p>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-slate-400 font-mono whitespace-nowrap">
                <Clock className="h-3 w-3 text-blue-600" />
                {format(new Date(log.createdAt), "PP p")}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Home Page ────────────────────────────────────────────────────────────────
function Home() {
  const { user } = useAuth();
  const router = useRouter();
  const colleges = Route.useLoaderData() as College[];
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (user?.role === "COLLEGE_ADMIN" && user.collegeCode) {
      router.navigate({ to: "/college/$code", params: { code: user.collegeCode } });
    }
  }, [user, router]);

  const handleDownloadCredentials = async () => {
    try {
      const accounts = await getCollegeCredentialsList();
      const csvContent = "data:text/csv;charset=utf-8,"
        + "Username / Code,Role,College Name,District,Contact Email,Password Status\n"
        + accounts.map(a => `"${a.username}","${a.role}","${a.collegeName}","${a.district}","${a.contactEmail}","${!a.mustChangePassword ? 'Changed by user' : a.role === 'SUPER_ADMIN' ? 'Default (must change on login)' : a.username + '123 (default, must change on login)'}"`).join("\n");

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `jntugv_authorized_accounts_${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      alert("Only Super Admin can export registered accounts: " + (err.message || "Unauthorized"));
    }
  };

  const engineeringCount = useMemo(
    () => colleges.filter(c => c.category === "Engineering").length,
    [colleges]
  );
  const pharmacyCount = useMemo(
    () => colleges.filter(c => c.category === "Pharmacy").length,
    [colleges]
  );

  // Filtered colleges for quick search dropdown
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return colleges.filter(c => 
      c.name.toLowerCase().includes(q) || 
      c.code.toLowerCase().includes(q) ||
      c.district.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [searchQuery, colleges]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <SiteHeader />

      {/* Hero: JNTU-GV campus photograph under a royal-blue scrim (left side kept dark for legible text) */}
      <section className="relative isolate overflow-hidden bg-blue-950 text-white">
        <img
          src="/jntugv-campus.jpg"
          alt="JNTU-GV Vizianagaram campus main building at sunrise"
          width={1471}
          height={1069}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover object-[50%_35%] lg:w-[62%]"
        />
        {/* Mobile: even scrim over the whole photo. Desktop: photo sits right, fading into solid blue behind the text. */}
        <div aria-hidden className="absolute inset-0 -z-10 bg-blue-950/75 lg:bg-transparent lg:bg-gradient-to-r lg:from-blue-950 lg:from-[38%] lg:via-blue-950/60 lg:via-[55%] lg:to-blue-950/5" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-blue-950 via-blue-950/0 via-45% to-transparent" />

        <div className="relative mx-auto max-w-7xl px-4 pt-20 pb-12 sm:px-6 lg:pt-28 lg:pb-14">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-blue-950/50 px-3.5 py-1 text-xs font-semibold text-blue-100 backdrop-blur-md mb-5">
              <ShieldCheck className="h-3.5 w-3.5 text-sky-300" />
              <span>Directorate of Academic Audit &amp; Affiliations, JNTU-GV</span>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl leading-[1.05] [text-shadow:0_2px_24px_rgb(23_37_84/0.6)]">
              Academic Ledger Portal
              <span className="mt-2 block text-xl font-semibold tracking-normal text-sky-200 sm:text-2xl">
                JNTU Gurajada Vizianagaram (ALP)
              </span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-blue-50/90 leading-relaxed max-w-2xl">
              One place for colleges affiliated to JNTU-GV: approved branches and intake, AICTE Extension of Approval
              records, cohort progression, and University Common Services (UCS) and affiliation fees.
            </p>

            {/* Quick College Search Bar */}
            <div className="relative mt-8 max-w-xl">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-4 z-10 h-5 w-5 text-blue-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Quick lookup by College Name, Code (e.g. 02, 33), or District..."
                  className="w-full rounded-2xl border border-white/20 bg-white/95 py-3.5 pl-12 pr-10 text-sm text-slate-900 shadow-xl placeholder:text-slate-400 outline-none backdrop-blur-md transition focus:border-white focus:bg-white focus:ring-4 focus:ring-blue-400/30"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3.5 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Quick Search Floating Results */}
              {searchQuery && (
                <div className="absolute left-0 right-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-blue-100 bg-white p-2 shadow-2xl">
                  {searchResults.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      No colleges found matching "{searchQuery}".
                    </div>
                  ) : (
                    searchResults.map(college => (
                      <Link
                        key={college.code}
                        to="/college/$code"
                        params={{ code: college.code }}
                        className="flex items-center justify-between gap-3 rounded-xl p-2.5 text-xs transition hover:bg-blue-50 text-slate-900"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="rounded-md bg-blue-100 px-2 py-0.5 font-bold font-mono text-blue-800 text-[11px]">
                            {college.code}
                          </span>
                          <span className="font-semibold truncate">{college.name}</span>
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0 font-medium">
                          {college.district} • {college.category}
                        </span>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Super Admin Quick Controls */}
            {user?.role === "SUPER_ADMIN" && (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <BulkExcelImportModal
                  scope="all"
                  colleges={colleges}
                  onApplied={() => router.invalidate()}
                />
                <button
                  onClick={handleDownloadCredentials}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white shadow-md backdrop-blur-md transition hover:bg-white/20 cursor-pointer"
                >
                  <Download className="h-4 w-4 text-sky-300" />
                  <span>Export Authorized Accounts CSV</span>
                </button>
              </div>
            )}
          </div>

          {/* Quick Metrics Cards */}
          <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 border-t border-white/15 pt-8">
            <div className="rounded-xl bg-blue-950/50 p-4 backdrop-blur-md border border-white/15">
              <div className="flex items-center gap-2 text-blue-200 text-xs font-semibold">
                <Building2 className="h-4 w-4 text-sky-300" />
                <span>Total Institutions</span>
              </div>
              <div className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
                {colleges.length}
              </div>
              <div className="mt-1 text-[11px] text-blue-200/70">Affiliated to JNTU GV</div>
            </div>

            <div className="rounded-xl bg-blue-950/50 p-4 backdrop-blur-md border border-white/15">
              <div className="flex items-center gap-2 text-blue-200 text-xs font-semibold">
                <GraduationCap className="h-4 w-4 text-sky-300" />
                <span>Engineering</span>
              </div>
              <div className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
                {engineeringCount}
              </div>
              <div className="mt-1 text-[11px] text-blue-200/70">Autonomous & Non-AUT</div>
            </div>

            <div className="rounded-xl bg-blue-950/50 p-4 backdrop-blur-md border border-white/15">
              <div className="flex items-center gap-2 text-blue-200 text-xs font-semibold">
                <FlaskConical className="h-4 w-4 text-sky-300" />
                <span>Pharmacy</span>
              </div>
              <div className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
                {pharmacyCount}
              </div>
              <div className="mt-1 text-[11px] text-blue-200/70">PCI & AICTE Approved</div>
            </div>

            <div className="rounded-xl bg-blue-950/50 p-4 backdrop-blur-md border border-white/15">
              <div className="flex items-center gap-2 text-blue-200 text-xs font-semibold">
                <FileCheck2 className="h-4 w-4 text-sky-300" />
                <span>AICTE EoA Sync</span>
              </div>
              <div className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
                100%
              </div>
              <div className="mt-1 text-[11px] text-blue-200/70">Intake Reconciliation</div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="mx-auto max-w-7xl flex-1 px-4 py-12 sm:px-6">
        
        {/* Academic Streams Header */}
        <div className="mb-6">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
            Affiliated Programs
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Select an Academic Stream
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Choose a stream to inspect affiliated colleges, approved branch intakes, fee calculations, and AICTE compliance.
          </p>
        </div>

        {/* 2 Massive Stream Cards in Blue & White */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Engineering Card */}
          <Link
            to="/category/$cat"
            params={{ cat: "Engineering" }}
            preload="intent"
            className="group relative overflow-hidden rounded-2xl border border-blue-100 bg-white p-7 shadow-lg shadow-blue-900/5 transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl hover:shadow-blue-600/10"
          >
            <div className="h-1.5 w-full bg-blue-600 absolute top-0 left-0" />
            
            <div className="flex items-start justify-between gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 transition group-hover:bg-blue-600 group-hover:text-white">
                <GraduationCap className="h-8 w-8" />
              </div>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 border border-blue-200/60">
                {engineeringCount} Colleges
              </span>
            </div>

            <h3 className="mt-5 text-2xl font-bold text-slate-900 group-hover:text-blue-600 transition">
              Engineering Colleges
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Autonomous and Non-Autonomous engineering colleges providing undergraduate and postgraduate technological programs under JNTU GV.
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">B.Tech</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">M.Tech</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">MBA</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">MCA</span>
            </div>

            <div className="mt-6 flex items-center gap-2 text-xs font-bold text-blue-600 group-hover:text-blue-700">
              <span>View affiliated engineering colleges</span>
              <ArrowRight className="h-4 w-4 transition transform group-hover:translate-x-1" />
            </div>
          </Link>

          {/* Pharmacy Card */}
          <Link
            to="/category/$cat"
            params={{ cat: "Pharmacy" }}
            preload="intent"
            className="group relative overflow-hidden rounded-2xl border border-blue-100 bg-white p-7 shadow-lg shadow-blue-900/5 transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl hover:shadow-blue-600/10"
          >
            <div className="h-1.5 w-full bg-sky-600 absolute top-0 left-0" />

            <div className="flex items-start justify-between gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 transition group-hover:bg-blue-600 group-hover:text-white">
                <FlaskConical className="h-8 w-8" />
              </div>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 border border-blue-200/60">
                {pharmacyCount} Colleges
              </span>
            </div>

            <h3 className="mt-5 text-2xl font-bold text-slate-900 group-hover:text-blue-600 transition">
              Pharmacy Colleges
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Approved pharmacy colleges under JNTU GV jurisdiction adhering to Pharmacy Council of India (PCI) and AICTE affiliation norms.
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">B.Pharm</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">M.Pharm</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">Pharm.D</span>
            </div>

            <div className="mt-6 flex items-center gap-2 text-xs font-bold text-blue-600 group-hover:text-blue-700">
              <span>View affiliated pharmacy colleges</span>
              <ArrowRight className="h-4 w-4 transition transform group-hover:translate-x-1" />
            </div>
          </Link>
        </div>

        {/* Portal Capabilities Overview (4 Cards) */}
        <div className="mt-14">
          <div className="mb-6">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
              System Architecture
            </span>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Portal Capabilities & Core Features
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 mb-3">
                <Calculator className="h-5 w-5" />
              </div>
              <h4 className="font-bold text-sm text-slate-900">Automated UCS Fee Calculation</h4>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Applies verified statutory fee rules per student across all UG and PG course programs automatically.
              </p>
            </div>

            <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 mb-3">
                <FileCheck2 className="h-5 w-5" />
              </div>
              <h4 className="font-bold text-sm text-slate-900">AICTE EoA Reconciliation</h4>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Seamlessly matches annual AICTE approval orders and intake ceilings against reported admission registers.
              </p>
            </div>

            <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 mb-3">
                <Layers className="h-5 w-5" />
              </div>
              <h4 className="font-bold text-sm text-slate-900">Cohort Year Progression</h4>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Models multi-year student retention from 1st Year intake through 4th Year graduation including lateral entry seats.
              </p>
            </div>

            <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 mb-3">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h4 className="font-bold text-sm text-slate-900">Cryptographic Audit Logging</h4>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Records all intake adjustments, fee payments, and data modifications with user timestamps and commit notes.
              </p>
            </div>
          </div>
        </div>

        {/* Super Admin Modules */}
        {user?.role === "SUPER_ADMIN" && (
          <>
            <CollegeDues />
            <RecentLogs />
          </>
        )}
      </main>

      {/* University Institutional Footer in Pure Blue & White */}
      <footer className="mt-auto border-t border-blue-100 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <img src="/logo.jpg" alt="JNTU GV" className="h-8 w-8 object-contain" />
            <div>
              <div className="font-bold text-slate-900">
                Academic Ledger Portal (ALP) • JNTU Gurajada Vizianagaram
              </div>
              <div className="text-[11px] text-slate-400">
                Directorate of Academic Audit & Affiliations • Andhra Pradesh, India
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-semibold text-blue-700">
            <Link to="/eoa" className="hover:underline">AICTE EoA Records</Link>
            <span>•</span>
            <Link to="/login" className="hover:underline">Portal Access</Link>
            <span>•</span>
            <Link to="/about" className="hover:underline">About Team</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
