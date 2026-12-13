import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { getColleges, updateCollegeServer, canViewFees, getBranchSections, type Branch, type College, type FeeRow, type SectionMetrics } from "@/lib/collegeStore";
import { ChevronLeft, Calculator, Pencil, Save, X, Plus, Trash2, Receipt, Download, FileText, Eye, Calendar, RefreshCw, Upload, Phone, Mail, MapPin, User, Globe, Lock } from "lucide-react";
import { exportCollegeDetailCsv } from "@/lib/exportCsv";
import { exportCollegePdf, previewCollegePdfUrl } from "@/lib/exportPdf";
import { downloadDemandNoticePdf } from "@/lib/demandNoticePdf";
import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/lib/authStore";
import { ACADEMIC_YEARS, useAcademicYear } from "@/lib/academicYear";
import { filterFeesByYear } from "@/lib/academicYearFilter";
import { getBranchOverride, setBranchOverride, clearBranchOverride, validateBranches } from "@/lib/branchOverrides";
import { BulkIntakeImport } from "@/components/BulkIntakeImport";
import { BulkExcelImportModal } from "@/components/BulkExcelImportModal";
import { getEoaIntake, getEoaDocuments } from "@/data/eoaRecords";
import { IntakeComparison } from "@/components/IntakeComparison";
import { AcademicProgression } from "@/components/AcademicProgression";
import { PaymentSubmissionModal } from "@/components/PaymentSubmissionModal";
import { PaymentSubmissionsTable } from "@/components/PaymentSubmissionsTable";
import { CollegeContactModal } from "@/components/CollegeContactModal";
import { toast } from "sonner";

import { getBranchesForYear, DATA_YEAR } from "@/lib/cohortProgression";
import { PortalLoader } from "@/components/PortalLoader";
import { SITE_NAME, UNIVERSITY_NAME, jsonLd, pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/college/$code")({
  staleTime: 5 * 60 * 1000,
  loader: async ({ params }) => {
    const all = await getColleges();
    const c = all.find((x) => x.code === params.code);
    if (!c) throw notFound();
    return c;
  },
  pendingComponent: () => <PortalLoader message="Loading College Details..." />,
  head: ({ params, loaderData: c }) => {
    if (!c) return pageSeo({ title: `${params.code} | ${SITE_NAME} — JNTU-GV`, path: `/college/${params.code}` });
    const kind = `${c.type === "AUT" ? "Autonomous" : "Non-Autonomous"} ${c.category}`;
    const seo = pageSeo({
      title: `${c.name} (${c.code}), ${c.district} — JNTUGV Affiliated ${c.category} College | ALP`,
      description: `${c.name} (${c.code}) is a${c.type === "AUT" ? "n" : ""} ${kind.toLowerCase()} college in ${c.district} affiliated to JNTU-GV (JNTU Gurajada Vizianagaram). View approved branches, intake, NAAC grade${c.naac ? ` (${c.naac})` : ""}, AICTE EoA records and contact details.`,
      path: `/college/${c.code}`,
    });
    return {
      ...seo,
      scripts: [
        jsonLd({
          "@context": "https://schema.org",
          "@type": "CollegeOrUniversity",
          name: c.name,
          identifier: c.code,
          description: `${kind} college affiliated to ${UNIVERSITY_NAME} (JNTU-GV).`,
          ...(c.website ? { sameAs: c.website } : {}),
          ...(c.year ? { foundingDate: String(c.year) } : {}),
          address: { "@type": "PostalAddress", addressLocality: c.district, addressRegion: "Andhra Pradesh", addressCountry: "IN" },
          memberOf: { "@id": "https://jntugv.edu.in/#university" },
        }),
      ],
    };
  },
  component: CollegePage,
});

function CollegePage() {
  const initial = Route.useLoaderData();
  const router = useRouter();

  const [academicYear, setAcademicYear] = useAcademicYear();
  const [college, setCollege] = useState<College>(initial);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<College>(initial);
  const [feePerStudent, setFeePerStudent] = useState<number>(1000);
  const [branchErrors, setBranchErrors] = useState<Record<number, string>>({});
  const [showCommitPrompt, setShowCommitPrompt] = useState(false);
  const [commitMessage, setCommitMessage] = useState("");
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentRefreshKey, setPaymentRefreshKey] = useState(0);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);

  const { user, isHydrated } = useAuth();
  const canEdit = user?.role === "SUPER_ADMIN" || (user?.role === "COLLEGE_ADMIN" && user.collegeCode === college.code);
  const showFees = canViewFees(user, college.code);
  const canEditFees = canEdit; // Allow Super Admin and authorized College Admin to edit fee records

  // Resolve branches for the active academic year (direct override, EoA, base DATA_YEAR, or auto-derived cohort progression)
  const [yearBranches, setYearBranches] = useState<Branch[]>([]);
  const [isDerivedYearData, setIsDerivedYearData] = useState(false);
  const [refYear, setRefYear] = useState(DATA_YEAR);

  // Unsaved edits are auto-stored per college + year for this browser session, so a reload,
  // year switch or failed save never loses typed data. Only "Save" writes to the database.
  const draftKey = `jntugv-draft-${college.code}-${academicYear}`;
  const [saving, setSaving] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<Date | null>(null);

  useEffect(() => {
    const res = getBranchesForYear(college, academicYear);
    setYearBranches(res.branches);
    setIsDerivedYearData(res.isDerived);
    setRefYear(res.refYear);
    setBranchErrors({});
    setCommitMessage(""); // else the default "Updated AY <old year> data" sticks across year switches
    let saved: College | null = null;
    try { saved = JSON.parse(sessionStorage.getItem(draftKey) || "null"); } catch {}
    if (saved) {
      setDraft(saved);
      setEditing(true);
      toast.info("Restored your unsaved changes for AY " + academicYear, { description: "Click Save to store them permanently." });
    } else {
      setEditing(false);
    }
  }, [college, academicYear]);

  useEffect(() => {
    if (!editing) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
      setDraftSavedAt(new Date());
    } catch {}
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [editing, draft, draftKey]);

  function clearDraft() {
    try { sessionStorage.removeItem(draftKey); } catch {}
    setDraftSavedAt(null);
  }

  // Replace only the saved year's branches; other years must stay in local state or they look "lost".
  function withYearBranches(base: College, branches: Branch[]): College {
    return { ...base, branches: [...base.branches.filter((b) => (b.academicYear || DATA_YEAR) !== academicYear), ...branches] };
  }

  useEffect(() => {
    if (!editing) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !e.repeat) {
        if (showCommitPrompt) return;
        const active = document.activeElement;
        if (active && (active.tagName === "BUTTON" || active.tagName === "A")) return;
        e.preventDefault();
        triggerSaveEdit();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editing, showCommitPrompt, draft]);

  const handleExcelApplyToEditor = (data: {
    collegeInfo: Partial<Omit<College, "branches" | "fees">>;
    branches: Branch[];
    fees: FeeRow[];
    otherBranches: { year: string; branches: Branch[] }[];
  }) => {
    setEditing(true);

    // Non-destructive merge for active year branches
    const currentBase = yearBranches.length > 0 ? yearBranches : college.branches;
    const mergedActive: Branch[] = currentBase.map((b) => ({ ...b }));
    data.branches.forEach((imp) => {
      const idx = mergedActive.findIndex(
        (b) => b.level === imp.level && b.course.trim().toLowerCase() === imp.course.trim().toLowerCase()
      );
      if (idx >= 0) {
        mergedActive[idx] = {
          ...mergedActive[idx],
          intake: imp.intake,
          joined: imp.joined !== undefined ? imp.joined : mergedActive[idx].joined,
          joined_y1: imp.joined_y1 !== undefined ? imp.joined_y1 : mergedActive[idx].joined_y1,
          joined_y2: imp.joined_y2 !== undefined ? imp.joined_y2 : mergedActive[idx].joined_y2,
          joined_y3: imp.joined_y3 !== undefined ? imp.joined_y3 : mergedActive[idx].joined_y3,
          joined_y4: imp.joined_y4 !== undefined ? imp.joined_y4 : mergedActive[idx].joined_y4,
          isUpdated: true,
        };
      } else {
        mergedActive.push({ ...imp, isUpdated: true });
      }
    });

    setDraft((prev) => ({
      ...prev,
      ...data.collegeInfo,
      branches: mergedActive,
      fees: canEditFees ? data.fees : prev.fees, // fee sheets apply only for Super Admin
    }));
    
    // Save other years branches directly to database
    data.otherBranches.forEach((item) => {
      const baseOther = (college.branches || []).filter((b) => (b.academicYear || DATA_YEAR) === item.year);
      const mergedOther: Branch[] = baseOther.map((b) => ({ ...b }));
      item.branches.forEach((imp) => {
        const idx = mergedOther.findIndex(
          (b) => b.level === imp.level && b.course.trim().toLowerCase() === imp.course.trim().toLowerCase()
        );
        if (idx >= 0) {
          mergedOther[idx] = { ...mergedOther[idx], ...imp, isUpdated: true, academicYear: item.year };
        } else {
          mergedOther.push({ ...imp, isUpdated: true, academicYear: item.year });
        }
      });
      clearBranchOverride(college.code, item.year);
      updateCollegeServer({
        data: {
          code: college.code,
          patch: { branches: mergedOther },
          academicYear: item.year,
          commitMessage: `Excel import update for AY ${item.year}`,
          userId: user?.id,
        },
      }).then(
        () => router.invalidate(),
        (err: any) => toast.error(`Excel import for AY ${item.year} was not saved.`, { description: err?.message }),
      );
    });

    // Update the UI branches list for the active year
    setYearBranches(mergedActive);
    setIsDerivedYearData(false);
  };

  const eoaDocs = getEoaDocuments(college.code);

  const hasYearData = yearBranches.length > 0;
  const activeBranches = editing ? draft.branches : yearBranches;

  const ug = activeBranches.filter((b) => b.level === "UG");
  const pg = activeBranches.filter((b) => b.level === "PG");
  const totalIntake = activeBranches.reduce((s, b) => s + (Number(b.intake) || 0), 0);
  const totalJoined = activeBranches.reduce((s, b) => {
    const yrTotal = (b.joined_y1||0) + (b.joined_y2||0) + (b.joined_y3||0) + (b.joined_y4||0);
    return s + (yrTotal > 0 ? yrTotal : (b.joined !== undefined && b.joined !== null ? Number(b.joined) : 0));
  }, 0);
  const totalFee = totalJoined * (Number(feePerStudent) || 0);

  const applicableFeesAll = (college.fees ?? []).filter((f) => f.category === "ALL" || f.category === college.type);
  const applicableFees = useMemo(() => filterFeesByYear(applicableFeesAll, academicYear), [applicableFeesAll, academicYear]);
  const courseRate = (level: "UG" | "PG"): number => {
    const re = level === "UG"
      ? /(UG|under\s*graduate|B\.?Tech|B\.?Pharm|per course)/i
      : /(PG|post\s*graduate|M\.?Tech|M\.?Pharm|per course)/i;
    const exclude = /application|inspection|affiliation/i;
    const row = applicableFees.find((f) => re.test(f.description) && !exclude.test(f.description));
    if (row && Number(row.feeAmount) > 0) return Number(row.feeAmount);
    return level === "PG" ? 30000 : 0;
  };
  const ugRate = courseRate("UG");
  const pgRate = courseRate("PG") || 30000;

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);
  async function openPreview() {
    setPreviewLoading(true);
    try {
      const url = await previewCollegePdfUrl(college, academicYear);
      setPreviewUrl(url);
    } finally {
      setPreviewLoading(false);
    }
  }
  function closePreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
  }

  function startEdit() {
    let seedBranches = yearBranches;
    if (seedBranches.length === 0) {
      seedBranches = getBranchesForYear(college, academicYear).branches;
    }

    setDraft({ ...JSON.parse(JSON.stringify(college)), branches: JSON.parse(JSON.stringify(seedBranches)) });
    setBranchErrors({});
    setEditing(true);
  }
  function cancelEdit() {
    if (!window.confirm("Discard all unsaved changes?")) return;
    clearDraft();
    setEditing(false);
    setBranchErrors({});
  }
  function triggerSaveEdit() {
    const { errors } = validateBranches(draft.branches);
    setBranchErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast.error("Please fix course intake errors before saving.");
      return;
    }

    // Pre-save validation for fee rows
    if (draft.fees) {
      for (let i = 0; i < draft.fees.length; i++) {
        const f = draft.fees[i];
        if (!f.description || !f.description.trim()) {
          toast.error(`Fee row #${i + 1} is missing a description.`);
          return;
        }
        if (f.feeAmount !== null && f.feeAmount !== undefined && f.feeAmount < 0) {
          toast.error(`Fee row #${i + 1} (${f.description}) has a negative fee amount.`);
          return;
        }
      }
    }

    if (!draft.name || !draft.name.trim()) {
      toast.error("College name cannot be blank.");
      return;
    }

    if (!commitMessage.trim()) setCommitMessage(`Updated AY ${academicYear} data`);
    setShowCommitPrompt(true);
  }

  async function confirmSaveEdit() {
    if (saving) return;
    const { branches } = validateBranches(draft.branches);
    const branchesWithYear = branches.map((b) => ({ ...b, academicYear }));
    const nextCollege = withYearBranches(draft, branchesWithYear);

    setSaving(true);
    try {
      await updateCollegeServer({ data: { code: college.code, patch: { ...draft, branches: branchesWithYear }, commitMessage, userId: user?.id, academicYear } });
    } catch (err: any) {
      const authErr = /sign in|password/i.test(err?.message || "");
      toast.error("Save failed — your changes are still kept in this browser.", {
        description: authErr ? `${err.message} Log in again in a new tab, then click Save here.` : err?.message,
        duration: 15000,
      });
      return; // keep the editor open so the draft isn't lost
    } finally {
      setSaving(false);
    }
    clearDraft();
    clearBranchOverride(college.code, academicYear);
    router.invalidate(); // drop the 5-min cached route data so other pages show the edit
    setCollege(nextCollege);
    setYearBranches(branchesWithYear);
    
    setEditing(false);
    setShowCommitPrompt(false);
    setCommitMessage("");
    toast.success("College data saved to database successfully!");
  }
  function resetYearOverride() {
    clearBranchOverride(college.code, academicYear);
    setYearBranches(academicYear === DATA_YEAR ? college.branches : []);
    toast.success(`Reset ${academicYear} course data to original database records.`);
  }
  function setBranch(i: number, patch: Partial<Branch>) {
    setDraft({ ...draft, branches: draft.branches.map((b, idx) => (idx === i ? { ...b, ...patch } : b)) });
    if (branchErrors[i]) {
      const next = { ...branchErrors };
      delete next[i];
      setBranchErrors(next);
    }
  }
  function addBranch() {
    setDraft({ ...draft, branches: [...draft.branches, { level: "UG", course: "New Course", intake: 0, joined: 0 }] });
  }
  function removeBranch(i: number) {
    setDraft({ ...draft, branches: draft.branches.filter((_, idx) => idx !== i) });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <SiteHeader />
      <div className="border-b border-blue-100 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/category/$cat"
            params={{ cat: college.category }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
          >
            <ChevronLeft className="h-4 w-4" /> Back to {college.category} Colleges
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <BulkExcelImportModal
                scope="single"
                collegeCode={college.code}
                colleges={[college]}
                currentYear={academicYear}
                onApplyToEditor={handleExcelApplyToEditor}
              />
            )}
            {canEdit && (
              <BulkIntakeImport
                collegeCode={college.code}
                currentYear={academicYear}
                onImported={(years) => {
                  if (years.includes(academicYear)) {
                    const o = getBranchOverride(college.code, academicYear);
                    if (o) setYearBranches(o);
                  }
                }}
              />
            )}
          </div>
        </div>
      </div>

      <main className={`mx-auto max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6 w-full ${editing ? "pb-24" : ""}`}>
        {/* College info */}
        <section className="rounded-xl border bg-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex-1">
              <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {college.code} · {college.type === "AUT" ? "Autonomous" : "Non-Autonomous"} · {college.category}
              </div>
              {editing ? (
                <input
                  className={`mt-2 w-full rounded-md border bg-background px-3 py-2 text-xl font-bold transition ${
                    draft.name !== college.name ? "bg-blue-50 dark:bg-blue-950/30 border-blue-500 text-blue-900 dark:text-blue-100" : ""
                  }`}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              ) : (
                <h1 className="mt-2 text-2xl font-bold">{college.name}</h1>
              )}
            </div>
            {editing ? (
              <div className="flex gap-2">
                <button onClick={triggerSaveEdit} className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
                  <Save className="h-4 w-4" /> Save
                </button>
                <button onClick={cancelEdit} className="inline-flex items-center gap-1 rounded-md border px-3 py-2 text-sm">
                  <X className="h-4 w-4" /> Cancel
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {showFees && (<>
                <button onClick={openPreview} disabled={previewLoading} className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm font-medium text-primary hover:bg-primary/20 disabled:opacity-50">
                  <Eye className="h-4 w-4" /> {previewLoading ? "Preparing…" : "Preview PDF"}
                </button>
                <button onClick={() => exportCollegePdf(college, academicYear)} className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90">
                  <FileText className="h-4 w-4" /> Export PDF
                </button>
                <button
                  type="button"
                  onClick={() => downloadDemandNoticePdf(college, academicYear)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-blue-300 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800 shadow-2xs hover:bg-blue-100 transition"
                  title="Download official university fee demand letter with letterhead, seal and account details"
                >
                  <FileText className="h-4 w-4 text-blue-600" />
                  <span>Demand Notice</span>
                </button>
                <button onClick={() => exportCollegeDetailCsv(college)} className="inline-flex items-center gap-1 rounded-md border px-3 py-2 text-sm hover:bg-accent">
                  <Download className="h-4 w-4" /> Export CSV
                </button>
                </>)}
                {canEdit && (
                  <button onClick={startEdit} className="inline-flex items-center gap-1 rounded-md border px-3 py-2 text-sm hover:bg-accent">
                    <Pencil className="h-4 w-4" /> Edit
                  </button>
                )}
                {showFees && (<>
                <button
                  onClick={() => {
                    const el = document.getElementById('affiliation-fees') || document.getElementById('fees-section');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }} 
                  className="inline-flex items-center gap-1 rounded-md border px-3 py-2 text-sm hover:bg-accent text-primary"
                >
                  Affiliation Fees
                </button>
                <button 
                  onClick={() => {
                    const el = document.getElementById('ucs-fees') || document.getElementById('fees-section');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }} 
                  className="inline-flex items-center gap-1 rounded-md border px-3 py-2 text-sm hover:bg-accent text-primary"
                >
                  UCS Fees
                </button>
                </>)}
                {canEdit && (
                  <button 
                    onClick={() => setIsPaymentModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/80 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 hover:border-blue-300 shadow-2xs transition"
                  >
                    <Upload className="h-3.5 w-3.5 text-blue-600" />
                    <span>Upload Challan</span>
                  </button>
                )}
              </div>

            )}


          </div>

          <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <Field label="District" value={editing ? draft.district : college.district} originalValue={college.district} editing={editing}
              onChange={(v) => setDraft({ ...draft, district: v })} />
            <Field label="Established" value={editing ? draft.year : college.year} originalValue={college.year} editing={editing}
              onChange={(v) => setDraft({ ...draft, year: v })} />
            <Field label="NAAC Grade" value={editing ? draft.naac : college.naac} originalValue={college.naac} editing={editing}
              onChange={(v) => setDraft({ ...draft, naac: v })} />
            <Field label="Programme" value={editing ? draft.programme : college.programme} originalValue={college.programme} editing={editing}
              onChange={(v) => setDraft({ ...draft, programme: v })} />
            <div className="sm:col-span-2 lg:col-span-4">
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">Website</dt>
              {editing ? (
                <input className={`mt-1 w-full rounded-md border bg-background px-3 py-1.5 transition ${
                  draft.website !== college.website ? "bg-blue-50 dark:bg-blue-950/30 border-blue-500 text-blue-900 dark:text-blue-100 font-semibold" : ""
                }`}
                  value={draft.website} onChange={(e) => setDraft({ ...draft, website: e.target.value })} />
              ) : (
                <dd className="mt-1">
                  {college.website ? (
                    <a href={college.website} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                      {college.website}
                    </a>
                  ) : "—"}
                </dd>
              )}
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">Contact Email (for fee reminders)</dt>
              {editing ? (
                <input
                  type="email"
                  className={`mt-1 w-full rounded-md border bg-background px-3 py-1.5 transition ${
                    (draft.email || "") !== (college.email || "") ? "bg-blue-50 dark:bg-blue-950/30 border-blue-500 text-blue-900 dark:text-blue-100 font-semibold" : ""
                  }`}
                  placeholder="principal@college.edu.in"
                  value={draft.email || ""}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                />
              ) : (
                <dd className="mt-1">
                  {college.email ? (
                    <a href={`mailto:${college.email}`} className="text-primary hover:underline">
                      {college.email}
                    </a>
                  ) : <span className="text-muted-foreground italic">Not set — click Edit to add</span>}
                </dd>
              )}
            </div>
          </dl>

          {/* Principal & Administrative Contact Card */}
          <div className="mt-6 rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50/60 via-white to-slate-50 p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100/80 pb-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-2xs">
                  <User className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    Principal &amp; Institutional Contact Directory
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Official communication details for fee demand statements, circulars, and university audit.
                  </p>
                </div>
              </div>

              {canEdit && (
                <button
                  type="button"
                  onClick={() => setIsContactModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50 hover:border-blue-300 shadow-2xs transition"
                >
                  <Pencil className="h-3.5 w-3.5 text-blue-600" />
                  <span>Edit Contact Details</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                  Principal In-Charge
                </span>
                <span className="font-bold text-slate-900 text-sm block">
                  {college.principalName || "Dr. Principal"}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                  Principal Mobile / Office
                </span>
                {college.principalPhone ? (
                  <a href={`tel:${college.principalPhone}`} className="font-bold text-blue-700 hover:underline flex items-center gap-1 text-xs">
                    <Phone className="h-3 w-3" />
                    <span>{college.principalPhone}</span>
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
                {college.alternatePhone && (
                  <span className="text-[10px] text-slate-500 block mt-0.5">Office: {college.alternatePhone}</span>
                )}
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                  Official Email
                </span>
                {college.email ? (
                  <a href={`mailto:${college.email}`} className="font-semibold text-blue-700 hover:underline flex items-center gap-1 text-xs truncate">
                    <Mail className="h-3 w-3 shrink-0" />
                    <span className="truncate">{college.email}</span>
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                  Campus Address
                </span>
                <span className="text-[11px] text-slate-600 block line-clamp-2" title={college.address}>
                  {college.address || `${college.district} District, Andhra Pradesh`}
                </span>
              </div>
            </div>
          </div>
        </section>

        {eoaDocs.length > 0 && (
          <section className="rounded-xl border bg-card p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Official EoA / PCI Records</h2>
                <p className="text-sm text-muted-foreground">
                  Source documents used to populate intake. Click to open the PDF.
                </p>
              </div>
            </div>
            <ul className="mt-4 divide-y rounded-lg border">
              {eoaDocs.map((d) => (
                <li key={d.url} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-primary" />
                    <div>
                      <div className="font-medium">{d.filename}</div>
                      <div className="text-xs text-muted-foreground">
                        {d.source} · AY {d.year}
                        {d.year === academicYear ? " · matches selected year" : ""}
                      </div>
                    </div>
                  </div>
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
                  >
                    <Download className="h-3.5 w-3.5" /> Open PDF
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!hasYearData && !editing ? (
          <section className="rounded-xl border border-dashed bg-card p-10 text-center">
            <Receipt className="mx-auto h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-3 text-lg font-semibold">No intake data saved for {academicYear}</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
              Official AICTE EoA / PCI records on file are for <span className="font-semibold text-primary">{DATA_YEAR}</span>.
              Switch the Academic Year above to {DATA_YEAR} to view those, or click <span className="font-semibold">Edit</span> to enter intake numbers for {academicYear}. Each year is saved separately and totals recompute when you switch years.
            </p>
            {canEdit && (
              <button onClick={startEdit} className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 shadow-sm transition-colors">
                <RefreshCw className="h-4 w-4" /> Generate Next Academic Year
              </button>
            )}
          </section>
        ) : (
          <>
        {/* Courses */}
        <section className="rounded-xl border bg-card p-6">
          {isDerivedYearData && !editing && (
            <div className="mb-4 flex items-center justify-between rounded-lg border border-blue-500/20 bg-blue-500/10 px-4 py-3 text-xs text-blue-800 dark:text-blue-200">
              <div className="flex items-center gap-2 font-medium">
                <RefreshCw className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>
                  Showing auto-mapped cohort progression for <span className="font-semibold">{academicYear}</span> (carried over from {refYear} records).
                </span>
              </div>
              {canEdit && (
                <button
                  onClick={startEdit}
                  className="ml-4 rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700 shadow-sm transition"
                >
                  Save / Edit {academicYear}
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Courses & Intake</h2>
              <p className="text-sm text-muted-foreground">
                AY <span className="font-semibold text-primary">{academicYear}</span> · Total intake: <span className="font-semibold text-foreground">{totalIntake}</span> students · Joined: <span className="font-semibold text-foreground">{totalJoined}</span> students
                across {activeBranches.length} branches
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!editing && getBranchOverride(college.code, academicYear) && canEdit && (
                <button onClick={resetYearOverride} className="inline-flex items-center gap-1 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/20 shadow-sm transition">
                  <X className="h-3.5 w-3.5" /> Clear Override & Reset to Original ({college.branches.length} branches)
                </button>
              )}
              {editing && (
                <button onClick={addBranch} className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm hover:bg-accent">
                  <Plus className="h-4 w-4" /> Add branch
                </button>
              )}
            </div>
          </div>

          <AcademicProgression 
            branches={editing ? draft.branches : activeBranches} 
            originalBranches={yearBranches}
            editing={editing} 
            setBranch={setBranch} 
            removeBranch={removeBranch} 
            ugRate={ugRate} 
            pgRate={pgRate} 
          />

        </section>

        {/* EoA vs Current comparison */}
        <IntakeComparison
          collegeCode={college.code}
          academicYear={academicYear}
          currentBranches={activeBranches}
        />

        {/* Per-branch calculator */}
        <PerBranchCalculator
          branches={activeBranches}
          ugRate={ugRate}
          pgRate={pgRate}
          onSaveBranches={!editing ? async (newBranches) => {
            const branchesWithYear = newBranches.map((b) => ({ ...b, academicYear }));
            const nextCollege = withYearBranches(college, branchesWithYear);
            try {
              await updateCollegeServer({ data: { code: college.code, patch: { branches: branchesWithYear }, academicYear } });
            } catch (err: any) {
              toast.error("Save failed — nothing was changed.", { description: err?.message });
              return;
            }
            clearBranchOverride(college.code, academicYear);
            router.invalidate();
            setCollege(nextCollege);
            setYearBranches(branchesWithYear);
          } : undefined}
        />

        {/* Calculator */}
        <section className="rounded-xl border bg-card p-6">
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">UCS Fee Estimator (Per Student)</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Estimates University Common Services (UCS) fee per student on rolls. Note: PG Affiliation Fees (M.Tech, MBA, MCA) are assessed per course/section in the University Fee Ledger below, not per student.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto_1fr]">
            <label className="block">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">Fee per student (₹)</span>
              <input
                type="number"
                value={feePerStudent}
                onChange={(e) => setFeePerStudent(Number(e.target.value))}
                className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-lg font-semibold"
              />
            </label>
            <div className="hidden self-end pb-3 text-2xl text-muted-foreground sm:block">×</div>
            <div className="self-end">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">Total joined students</span>
              <div className="mt-1 rounded-md border bg-muted/50 px-3 py-2 text-lg font-semibold tabular-nums">
                {totalJoined} <span className="text-xs font-normal text-muted-foreground">({totalIntake} intake)</span>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-lg bg-primary p-5 text-primary-foreground">
            <div className="text-xs uppercase tracking-widest opacity-80">Total fee collection</div>
            <div className="mt-1 text-3xl font-bold tabular-nums">
              ₹{totalFee.toLocaleString("en-IN")}
            </div>
            <div className="mt-1 text-xs opacity-80">
              {totalJoined} joined students × ₹{(Number(feePerStudent) || 0).toLocaleString("en-IN")}
            </div>
          </div>

          {ug.length > 0 && (
            <Breakdown label="UG only" students={ug.reduce((s, b) => {
              const yrTotal = (b.joined_y1||0) + (b.joined_y2||0) + (b.joined_y3||0) + (b.joined_y4||0);
              return s + (yrTotal > 0 ? yrTotal : (b.joined !== undefined && b.joined !== null ? Number(b.joined) : 0));
            }, 0)} fee={feePerStudent} />
          )}
          {pg.length > 0 && (
            <Breakdown label="PG only" students={pg.reduce((s, b) => {
              const yrTotal = (b.joined_y1||0) + (b.joined_y2||0) + (b.joined_y3||0) + (b.joined_y4||0);
              return s + (yrTotal > 0 ? yrTotal : (b.joined !== undefined && b.joined !== null ? Number(b.joined) : 0));
            }, 0)} fee={feePerStudent} />
          )}
        </section>
          </>
        )}

        {/* Fees (from JNTU GV records) — only for Super Admin or this college's own login */}
        {!showFees ? isHydrated && (
          <section className="rounded-xl border border-dashed bg-card p-10 text-center">
            <Lock className="mx-auto h-8 w-8 text-muted-foreground" />
            <h2 className="mt-3 text-lg font-semibold">Fee details are restricted</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {user
                ? "Fee ledgers and payment submissions are visible only to this college's account and the University Directorate."
                : "Sign in with this college's account to view its fee ledger and payment submissions."}
            </p>
            {!user && (
              <Link to="/login" className="mt-4 inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                Sign in
              </Link>
            )}
          </section>
        ) : (<>
        <FeesSection
          fees={(editing ? draft.fees : college.fees) ?? []}
          originalFees={college.fees ?? []}
          type={college.type}
          academicYear={academicYear}
          editing={editing && canEditFees}
          canEdit={canEditFees}
          onChange={(next) => setDraft({ ...draft, fees: next })}
          onStartEdit={startEdit}
          onOpenSubmitModal={canEdit ? () => setIsPaymentModalOpen(true) : undefined}
        />

        {/* Bank Counterfoil & Challan Submissions Workflow */}
        <PaymentSubmissionsTable
          key={paymentRefreshKey}
          collegeCode={college.code}
          collegeName={college.name}
          academicYear={academicYear}
          onOpenSubmitModal={canEdit ? () => setIsPaymentModalOpen(true) : undefined}
          title={`Bank Challan & Payment Submissions (${college.code})`}
          subtitle={`Counterfoils and bank payment proofs uploaded for AY ${academicYear}. Super Admin verifies against bank statement before crediting.`}
        />
        </>)}

      </main>


      {previewUrl && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/70 p-4 backdrop-blur-sm" onClick={closePreview}>
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col overflow-hidden rounded-lg border bg-card shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b bg-secondary/40 px-4 py-2">
              <div className="text-sm">
                <span className="font-semibold">PDF Preview</span>
                <span className="ml-2 text-muted-foreground">{college.name} · {academicYear}</span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => exportCollegePdf(college, academicYear)} className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90">
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
                <button onClick={closePreview} className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs hover:bg-accent">
                  <X className="h-3.5 w-3.5" /> Close
                </button>
              </div>
            </div>
            <iframe title="PDF Preview" src={previewUrl} className="flex-1 w-full bg-white" />
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-amber-300 bg-amber-50 shadow-lg">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
            <p className="text-xs text-amber-900">
              <strong>Unsaved changes (AY {academicYear}).</strong>{" "}
              {draftSavedAt ? `Draft auto-saved in this browser at ${draftSavedAt.toLocaleTimeString()}.` : "Draft is auto-saved in this browser."}{" "}
              Click <strong>Save to Database</strong> to store permanently.
            </p>
            <div className="flex gap-2">
              <button onClick={cancelEdit} className="rounded-md border bg-white px-3 py-1.5 text-sm hover:bg-accent">Discard</button>
              <button onClick={triggerSaveEdit} disabled={saving} className="inline-flex items-center gap-1 rounded-md bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save to Database"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCommitPrompt && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setShowCommitPrompt(false)}>
          <div className="mx-auto w-full max-w-md rounded-lg border bg-card p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold">Commit Changes</h3>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">Please provide a short description of the changes you made.</p>
            <textarea
              className="w-full rounded-md border bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              rows={3}
              placeholder="e.g., Updated 2024-25 intake for CSE, fixed UCS fees..."
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              autoFocus
            />
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setShowCommitPrompt(false)} className="rounded-md border px-4 py-2 text-sm hover:bg-accent">
                Cancel
              </button>
              <button
                onClick={confirmSaveEdit}
                disabled={!commitMessage.trim() || saving}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {saving ? "Saving…" : "Confirm Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Challan Upload Modal */}
      <PaymentSubmissionModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        onSuccess={async () => {
          setPaymentRefreshKey((k) => k + 1);
          try {
            const all = await getColleges();
            const c = all.find((x) => x.code === college.code);
            if (c) {
              setCollege(c);
              setDraft(c);
            }
          } catch {}
        }}
        collegeCode={college.code}
        collegeName={college.name}
        defaultAcademicYear={academicYear}
      />

      {/* College Principal & Contact Edit Modal */}
      <CollegeContactModal
        college={college}
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        onSuccess={(patch) => {
          setCollege((prev) => ({ ...prev, ...patch }));
          setDraft((prev) => ({ ...prev, ...patch }));
        }}
      />
    </div>
  );
}

function FeesSection({ fees, originalFees, type, academicYear, editing, canEdit, onChange, onStartEdit, onOpenSubmitModal }: { fees: import("@/lib/collegeStore").FeeRow[]; originalFees?: import("@/lib/collegeStore").FeeRow[]; type: "AUT" | "NONAUT"; academicYear: string; editing: boolean; canEdit: boolean; onChange: (next: import("@/lib/collegeStore").FeeRow[]) => void; onStartEdit: () => void; onOpenSubmitModal?: () => void }) {
  const isApplication = (d: string) => d.toLowerCase().includes("application");
  const isInspection = (d: string) => d.toLowerCase().includes("inspection");
  const isAffiliation = (d: string) => d.toLowerCase().includes("affiliation") || /m\.tech|m\.pharmacy|per course/i.test(d);
  const isUCS = (d: string) => d.toLowerCase().includes("common service") || d.toLowerCase().includes("admission") || d.toLowerCase().includes("clearance") || d.toLowerCase().includes("ucs");

  function initializeStandardFees() {
    const stdFees = [
      { description: "Application Fee", category: type },
      { description: "Inspection Fee", category: type },
      { description: "Affiliation Fee", category: type },
      { description: "Common Service Fee (UCS)", category: type }
    ];
    const newFees = stdFees.map((f) => ({
      ...f,
      sno: null,
      feeAmount: 0,
      totalDemand: 0,
      totalCollection: 0,
      totalDue: 0,
      dateOfCredit: null,
      paymentRef: null,
      academicYear
    })) as import("@/lib/collegeStore").FeeRow[];
    onChange([...fees, ...newFees]);
  }

  function updateFee(originalIdx: number, patch: Partial<import("@/lib/collegeStore").FeeRow>) {
    const next = fees.map((f, i) => {
      if (i !== originalIdx) return f;
      const merged = { ...f, ...patch };
      // Auto-calc Due = Demand - Collection when either changes
      if ("totalDemand" in patch || "totalCollection" in patch) {
        const d = Number(merged.totalDemand) || 0;
        const c = Number(merged.totalCollection) || 0;
        merged.totalDue = d - c;
      }
      return merged;
    });
    onChange(next);
  }
  function addFee() {
    onChange([...fees, { sno: null, description: "New fee", category: type, feeAmount: 0, totalDemand: 0, totalCollection: 0, totalDue: 0, dateOfCredit: null, paymentRef: null, academicYear }]);
  }
  function renewFees() {
    const previousFees = fees.filter(f => f.category === "ALL" || f.category === type);
    const unique = new Map<string, import("@/lib/collegeStore").FeeRow>();
    previousFees.forEach(f => unique.set(f.description, f));
    const renewed = Array.from(unique.values()).map(f => ({
      ...f,
      sno: null,
      totalDemand: 0,
      totalCollection: 0,
      totalDue: 0,
      dateOfCredit: null,
      paymentRef: null,
      academicYear
    }));
    onChange([...fees, ...renewed]);
  }
  function removeFee(originalIdx: number) {
    onChange(fees.filter((_, i) => i !== originalIdx));
  }

  // Index map so edits target original row indices even after filtering
  const indexed = fees.map((f, originalIdx) => ({ f, originalIdx }));
  const applicableAll = indexed.filter(({ f }) => f.category === "ALL" || f.category === type);
  const applicableYearSet = new Set(filterFeesByYear(applicableAll.map((x) => x.f), academicYear));
  let applicable = applicableAll.filter(({ f }) => applicableYearSet.has(f));

  // Removed NONAUT filter so all fees apply to all colleges

  const groups = [
    { title: "Application Fees", match: isApplication, key: "application" },
    { title: "Inspection Fees", match: isInspection, key: "inspection" },
    { title: "Affiliation Fees", match: isAffiliation, key: "affiliation" },
    { title: "UCS Fees", match: isUCS, key: "ucs" },
  ];

  const used = new Set<number>();
  const sectionsToRender = groups.map((g) => {
    const items = applicable.filter(({ f, originalIdx }) => {
      if (used.has(originalIdx)) return false;
      if (g.match(f.description)) {
        used.add(originalIdx);
        return true;
      }
      return false;
    });
    return { title: g.title, key: g.key, items };
  });

  const otherItems = type === "AUT"
    ? applicable.filter(({ f, originalIdx }) => !used.has(originalIdx))
    : [];

  const rawSections = [
    ...sectionsToRender,
    ...(otherItems.length > 0 ? [{ title: "Other Fees", key: "other", items: otherItems }] : [])
  ];

  const sections = rawSections.filter((s) => s.items.length > 0);

  const totalCollection = applicable.reduce((s, { f }) => s + (Number(f.totalCollection) || 0), 0);
  const totalDue = applicable.reduce((s, { f }) => s + (Number(f.totalDue) || 0), 0);

  if (applicable.length === 0 && !editing) {
    return (
      <section id="fees-section" className="rounded-xl border border-dashed bg-card p-10 text-center">
        <Receipt className="mx-auto h-10 w-10 text-muted-foreground/60" />
        <h2 className="mt-3 text-lg font-semibold">No fee data saved for {academicYear}</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
          There are no Application, Inspection, Affiliation, or UCS fees recorded for this academic year.
        </p>
        {canEdit && (
          <button onClick={onStartEdit} className="mt-4 inline-flex items-center gap-1 rounded-md border px-3 py-2 text-sm hover:bg-accent">
            <Pencil className="h-4 w-4" /> Enter fee data for {academicYear}
          </button>
        )}
      </section>
    );
  }

  return (
    <section id="fees-section" className="rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">Fees on Record</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Showing {applicable.length} of {applicableAll.length} record{applicableAll.length === 1 ? "" : "s"} for AY <span className="font-semibold text-primary">{academicYear}</span>
          </p>
        </div>
        <div className="flex items-start gap-4">
          <div className="text-right text-xs text-muted-foreground">
            <div>Total collected: <span className="font-semibold text-foreground tabular-nums">₹{totalCollection.toLocaleString("en-IN")}</span></div>
            <div>Total due: <span className={`font-semibold tabular-nums ${totalDue > 0 ? "text-destructive" : "text-foreground"}`}>₹{totalDue.toLocaleString("en-IN")}</span></div>
          </div>
          {onOpenSubmitModal && !editing && (
            <button
              type="button"
              onClick={onOpenSubmitModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 hover:border-blue-300 shadow-2xs transition"
            >
              <Upload className="h-3.5 w-3.5 text-blue-600" />
              <span>Upload Challan</span>
            </button>
          )}
          {editing && (
            <div className="flex gap-2">
              {applicable.length === 0 && fees.length > 0 && (
                <button onClick={renewFees} className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/20">
                  <RefreshCw className="h-4 w-4" /> Renew Fees
                </button>
              )}
              {applicable.length === 0 && (
                <button onClick={initializeStandardFees} className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/20">
                  <Plus className="h-4 w-4" /> Add Standard Fees
                </button>
              )}
              <button onClick={addFee} className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm hover:bg-accent">
                <Plus className="h-4 w-4" /> Add fee
              </button>
            </div>
          )}
        </div>
      </div>

      {applicable.length === 0 && (
        <p className="mt-4 rounded-md border border-dashed bg-muted/30 px-4 py-3 text-sm italic text-muted-foreground">
          No fee records dated within academic year {academicYear} for this college.
        </p>
      )}

      {sections.map((sec) => (
        <div key={sec.title} id={sec.key === 'affiliation' ? 'affiliation-fees' : sec.key === 'ucs' ? 'ucs-fees' : undefined} className="mt-5 scroll-mt-24">
          <h3 className="mb-2 font-semibold">{sec.title}</h3>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2">Description</th>
                  <th className="px-4 py-2 text-right">Fee</th>
                  <th className="px-4 py-2 text-right">Demand</th>
                  <th className="px-4 py-2 text-right">Collection</th>
                  <th className="px-4 py-2 text-right">Due</th>
                  <th className="px-4 py-2">Date</th>
                  <th className="px-4 py-2">DD No./RTGS/SBI Collect</th>
                  {editing && <th className="w-10"></th>}
                </tr>
              </thead>
              <tbody className="divide-y">
                {sec.items.map(({ f, originalIdx }) => {
                  const origFee = originalFees?.[originalIdx];
                  const isDescChanged = editing && (!origFee || f.description !== origFee.description);
                  const isAmountChanged = editing && (!origFee || Number(f.feeAmount) !== Number(origFee.feeAmount));
                  const isDemandChanged = editing && (!origFee || Number(f.totalDemand) !== Number(origFee.totalDemand));
                  const isCollectionChanged = editing && (!origFee || Number(f.totalCollection) !== Number(origFee.totalCollection));
                  const isDateChanged = editing && (!origFee || String(f.dateOfCredit ?? "").trim() !== String(origFee.dateOfCredit ?? "").trim());
                  const isRefChanged = editing && (!origFee || String(f.paymentRef ?? "").trim() !== String(origFee.paymentRef ?? "").trim());

                  return (
                    <tr key={originalIdx}>
                      <td className="px-4 py-2">
                        {editing ? (
                          <input className={`w-full rounded border bg-background px-2 py-1 transition ${
                            isDescChanged ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500 text-emerald-900 dark:text-emerald-100 font-semibold" : ""
                          }`} value={f.description}
                            onChange={(e) => updateFee(originalIdx, { description: e.target.value })} />
                        ) : f.description}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {editing ? (
                          <input type="number" className={`w-24 rounded border bg-background px-2 py-1 text-right transition ${
                            isAmountChanged ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500 text-emerald-900 dark:text-emerald-100 font-semibold" : ""
                          }`} value={f.feeAmount ?? 0}
                            onChange={(e) => updateFee(originalIdx, { feeAmount: Number(e.target.value) })} />
                        ) : `₹${(f.feeAmount ?? 0).toLocaleString("en-IN")}`}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {editing ? (
                          <input type="number" className={`w-28 rounded border bg-background px-2 py-1 text-right transition ${
                            isDemandChanged ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500 text-emerald-900 dark:text-emerald-100 font-semibold" : ""
                          }`} value={f.totalDemand ?? 0}
                            onChange={(e) => updateFee(originalIdx, { totalDemand: Number(e.target.value) })} />
                        ) : `₹${(f.totalDemand ?? 0).toLocaleString("en-IN")}`}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {editing ? (
                          <input type="number" className={`w-28 rounded border bg-background px-2 py-1 text-right transition ${
                            isCollectionChanged ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500 text-emerald-900 dark:text-emerald-100 font-semibold" : ""
                          }`} value={f.totalCollection ?? 0}
                            onChange={(e) => updateFee(originalIdx, { totalCollection: Number(e.target.value) })} />
                        ) : `₹${(f.totalCollection ?? 0).toLocaleString("en-IN")}`}
                      </td>
                      <td className={`px-4 py-2 text-right tabular-nums ${(f.totalDue ?? 0) > 0 ? "text-destructive font-medium" : ""}`}>
                        ₹{(f.totalDue ?? 0).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-2 text-muted-foreground">
                        {editing ? (
                          <input className={`w-28 rounded border bg-background px-2 py-1 transition ${
                            isDateChanged ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500 text-emerald-900 dark:text-emerald-100 font-semibold" : ""
                          }`} placeholder="DD.MM.YYYY" value={f.dateOfCredit ?? ""}
                            onChange={(e) => updateFee(originalIdx, { dateOfCredit: e.target.value })} />
                        ) : (f.dateOfCredit ? (typeof f.dateOfCredit === "object" ? new Date(f.dateOfCredit).toLocaleDateString("en-IN") : String(f.dateOfCredit)) : "—")}
                      </td>
                      <td className="px-4 py-2 text-muted-foreground">
                        {editing ? (
                          <input className={`w-40 rounded border bg-background px-2 py-1 transition ${
                            isRefChanged ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500 text-emerald-900 dark:text-emerald-100 font-semibold" : ""
                          }`} placeholder="Ref No." value={f.paymentRef ?? ""}
                            onChange={(e) => updateFee(originalIdx, { paymentRef: e.target.value })} />
                        ) : (f.paymentRef ? String(f.paymentRef) : "—")}
                      </td>
                    {editing && (
                      <td className="px-2 text-right">
                        <button onClick={() => removeFee(originalIdx)} className="text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </section>
  );
}


function Field({ label, value, originalValue, editing, onChange }: { label: string; value: string; originalValue?: string; editing: boolean; onChange: (v: string) => void }) {
  const isChanged = editing && originalValue !== undefined && String(value ?? "").trim() !== String(originalValue ?? "").trim();
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      {editing ? (
        <input className={`mt-1 w-full rounded-md border bg-background px-3 py-1.5 transition ${
          isChanged ? "bg-blue-50 dark:bg-blue-950/30 border-blue-500 text-blue-900 dark:text-blue-100 font-semibold" : ""
        }`}
          value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <dd className="mt-1 font-medium">{value || "—"}</dd>
      )}
    </div>
  );
}

function Breakdown({ label, students, fee }: { label: string; students: number; fee: number }) {
  return (
    <div className="mt-3 flex items-center justify-between rounded-md border px-4 py-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">
        {students} × ₹{fee.toLocaleString("en-IN")} ={" "}
        <span className="font-semibold">₹{(students * fee).toLocaleString("en-IN")}</span>
      </span>
    </div>
  );
}

function PerBranchCalculator({ branches, ugRate, pgRate, onSaveBranches }: { branches: Branch[]; ugRate: number; pgRate: number; onSaveBranches?: (b: Branch[]) => void }) {
  // Default PG affiliation fee is 30,000 per section
  const defaultPgRate = pgRate > 0 ? pgRate : 30000;

  // Per-branch rate overrides keyed by "level:course"
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [joinedEdits, setJoinedEdits] = useState<Record<string, number>>({});
  // Section edits keyed by "level:course" -> SectionMetrics[]
  const [sectionEdits, setSectionEdits] = useState<Record<string, SectionMetrics[]>>({});

  const keyOf = (b: Branch) => `${b.level}:${b.course}`;
  const rateOf = (b: Branch) => {
    const k = keyOf(b);
    if (overrides[k] !== undefined) return overrides[k];
    if (b.rate !== undefined && b.rate !== null) return b.rate;
    return b.level === "UG" ? ugRate : defaultPgRate;
  };

  const getBranchSectionsList = (b: Branch): SectionMetrics[] => {
    const k = keyOf(b);
    if (sectionEdits[k] !== undefined) return sectionEdits[k];
    return getBranchSections(b);
  };

  const updateSection = (b: Branch, secIdx: number, patch: Partial<SectionMetrics>) => {
    const k = keyOf(b);
    const cur = getBranchSectionsList(b);
    const next = cur.map((s, i) => (i === secIdx ? { ...s, ...patch } : s));
    setSectionEdits({ ...sectionEdits, [k]: next });
  };

  const addSection = (b: Branch) => {
    const k = keyOf(b);
    const cur = getBranchSectionsList(b);
    const letters = ["A", "B", "C", "D", "E", "F"];
    const nextLetter = letters[cur.length] || `${cur.length + 1}`;
    const newSec: SectionMetrics = {
      name: `Section ${nextLetter} (Section ${cur.length + 1})`,
      intake: 60,
      joined: 60,
    };
    setSectionEdits({ ...sectionEdits, [k]: [...cur, newSec] });
  };

  const removeSection = (b: Branch, secIdx: number) => {
    const k = keyOf(b);
    const cur = getBranchSectionsList(b);
    if (cur.length <= 1) return;
    const next = cur.filter((_, i) => i !== secIdx);
    setSectionEdits({ ...sectionEdits, [k]: next });
  };

  const getEffectiveIntake = (b: Branch): number => {
    if (b.level === "PG") {
      const secs = getBranchSectionsList(b);
      return secs.reduce((s, sec) => s + (Number(sec.intake) || 0), 0);
    }
    return Number(b.intake) || 0;
  };

  const getEffectiveJoined = (b: Branch): number => {
    const k = keyOf(b);
    if (b.level === "PG") {
      const secs = getBranchSectionsList(b);
      return secs.reduce((s, sec) => s + (Number(sec.joined) || 0), 0);
    }
    if (joinedEdits[k] !== undefined) return joinedEdits[k];
    const yrTotal = (b.joined_y1 || 0) + (b.joined_y2 || 0) + (b.joined_y3 || 0) + (b.joined_y4 || 0);
    if (yrTotal > 0) return yrTotal;
    return b.joined !== undefined && b.joined !== null ? Number(b.joined) : 0;
  };

  const rows = branches.map((b) => {
    const rate = rateOf(b);
    const intake = getEffectiveIntake(b);
    const k = keyOf(b);
    const joined = getEffectiveJoined(b);
    const sections = getBranchSectionsList(b);
    const sectionCount = b.level === "PG" ? sections.length : 0;
    // Section-wise for PG (per section fee), per-student for UG
    const total = b.level === "PG" ? rate * sectionCount : rate * joined;
    return { b, rate, intake, joined, sections, sectionCount, total, k };
  });

  const ugRows = rows.filter((r) => r.b.level === "UG");
  const pgRows = rows.filter((r) => r.b.level === "PG");
  const ugIntake = ugRows.reduce((s, r) => s + r.intake, 0);
  const pgIntake = pgRows.reduce((s, r) => s + r.intake, 0);
  const ugJoined = ugRows.reduce((s, r) => s + r.joined, 0);
  const pgJoined = pgRows.reduce((s, r) => s + r.joined, 0);
  const pgSectionsTotal = pgRows.reduce((s, r) => s + r.sectionCount, 0);
  const ugTotal = ugRows.reduce((s, r) => s + r.total, 0);
  const pgTotal = pgRows.reduce((s, r) => s + r.total, 0);
  const grand = ugTotal + pgTotal;

  function handleSaveChanges() {
    if (!onSaveBranches) return;
    const nextBranches = branches.map((b) => {
      const k = keyOf(b);
      const isPg = b.level === "PG";
      const customRate = overrides[k] !== undefined ? overrides[k] : b.rate;
      const isRateEdited = overrides[k] !== undefined;

      if (isPg && (sectionEdits[k] !== undefined || joinedEdits[k] !== undefined || isRateEdited)) {
        const sections = getBranchSectionsList(b);
        const totalIntake = sections.reduce((s, sec) => s + (Number(sec.intake) || 0), 0);
        const totalJoined = sections.reduce((s, sec) => s + (Number(sec.joined) || 0), 0);
        const pd = (b.progression_data || {}) as Record<string, any>;
        const effectiveRate = customRate !== undefined ? customRate : defaultPgRate;
        const newPd = {
          ...pd,
          sections,
          rate: effectiveRate,
          y1: { ...(pd.y1 || {}), active: totalJoined },
        };
        return {
          ...b,
          intake: totalIntake || b.intake,
          joined: totalJoined,
          sections,
          rate: effectiveRate,
          progression_data: newPd as any,
          isUpdated: true,
        };
      } else if (joinedEdits[k] !== undefined || isRateEdited) {
        const pd = (b.progression_data || {}) as Record<string, any>;
        const effectiveRate = customRate !== undefined ? customRate : b.rate;
        const newPd = {
          ...pd,
          ...(effectiveRate !== undefined ? { rate: effectiveRate } : {}),
        };
        return {
          ...b,
          ...(joinedEdits[k] !== undefined ? { joined: joinedEdits[k] } : {}),
          ...(effectiveRate !== undefined ? { rate: effectiveRate } : {}),
          progression_data: newPd as any,
          isUpdated: true,
        };
      }
      return b;
    });

    onSaveBranches(nextBranches);
    setJoinedEdits({});
    setSectionEdits({});
    setOverrides({});
  }

  function renderUgGroup(list: typeof ugRows, subIntake: number, subJoined: number, subTotal: number) {
    if (list.length === 0) return null;
    return (
      <div className="mt-5">
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="font-semibold">Undergraduate</h3>
          <span className="text-xs text-muted-foreground">
            {subJoined} joined / {subIntake} intake · <span className="font-semibold text-foreground tabular-nums">₹{subTotal.toLocaleString("en-IN")}</span>
          </span>
        </div>
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Branch</th>
                <th className="px-4 py-2.5 w-24 text-right">Total Intake</th>
                <th className="px-4 py-2.5 w-28 text-right">Joined</th>
                <th className="px-4 py-2.5 w-40 text-right">Rate (₹/student)</th>
                <th className="px-4 py-2.5 w-32 text-center">×</th>
                <th className="px-4 py-2.5 w-40 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {list.map((r, i) => (
                <tr key={`${r.k}#${i}`} className="hover:bg-accent/30">
                  <td className="px-4 py-2.5">{r.b.course}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{r.intake}</td>
                  <td className="px-4 py-2.5 text-right">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      placeholder={String(r.intake)}
                      value={joinedEdits[r.k] !== undefined ? joinedEdits[r.k] : r.joined}
                      onChange={(e) => setJoinedEdits({ ...joinedEdits, [r.k]: e.target.value === "" ? r.intake : Number(e.target.value) })}
                      className={`w-20 rounded border bg-background px-2 py-1 text-right tabular-nums font-medium ${joinedEdits[r.k] !== undefined ? "border-primary" : ""}`}
                      disabled={!onSaveBranches}
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <input
                      type="number"
                      value={r.rate}
                      onChange={(e) => setOverrides({ ...overrides, [r.k]: Number(e.target.value) })}
                      className="w-28 rounded border bg-background px-2 py-1 text-right tabular-nums"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-center text-xs text-muted-foreground tabular-nums">
                    {r.joined} × ₹{r.rate.toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-primary">
                    ₹{r.total.toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-primary/5">
              <tr>
                <td className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Undergraduate Subtotal</td>
                <td className="px-4 py-2 text-right font-semibold tabular-nums text-muted-foreground">{subIntake}</td>
                <td className="px-4 py-2 text-right font-semibold tabular-nums">{subJoined}</td>
                <td className="px-4 py-2"></td>
                <td className="px-4 py-2"></td>
                <td className="px-4 py-2 text-right font-bold tabular-nums text-primary">₹{subTotal.toLocaleString("en-IN")}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    );
  }

  function renderPgGroup(list: typeof pgRows, subIntake: number, subJoined: number, subTotal: number) {
    if (list.length === 0) return null;
    const subSections = list.reduce((s, r) => s + r.sectionCount, 0);
    return (
      <div className="mt-6">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-foreground text-base">Postgraduate Courses & Section Breakdown</h3>
              <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                Section-wise (₹30,000 / section)
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              PG affiliation fee is assessed section-wise (₹30,000 per 60-seat section) rather than per student. You can adjust intake/joined per section, add/remove sections, or edit the rate per section.
            </p>
          </div>
          <span className="text-xs text-muted-foreground">
            {subSections} section{subSections > 1 ? "s" : ""} · {subJoined} joined / {subIntake} intake · <span className="font-semibold text-foreground tabular-nums">₹{subTotal.toLocaleString("en-IN")}</span>
          </span>
        </div>
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 w-44">Course</th>
                <th className="px-4 py-2.5 text-left">Section-wise Division (Intake & Joined)</th>
                <th className="px-4 py-2.5 w-24 text-right">Total Intake</th>
                <th className="px-4 py-2.5 w-24 text-right">Total Joined</th>
                <th className="px-4 py-2.5 w-36 text-right">Rate (₹/section)</th>
                <th className="px-4 py-2.5 w-36 text-right">Total Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {list.map((r, i) => {
                const sections = r.sections;
                const isModified = sectionEdits[r.k] !== undefined;
                const isRateModified = overrides[r.k] !== undefined;
                return (
                  <tr key={`${r.k}#${i}`} className="hover:bg-accent/30">
                    <td className="px-4 py-3 align-top font-medium">
                      <div className="font-bold text-slate-900 dark:text-slate-100">{r.b.course}</div>
                      <span className="text-[11px] text-muted-foreground">
                        {sections.length} Section{sections.length > 1 ? "s" : ""}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {sections.map((sec, secIdx) => (
                          <div
                            key={secIdx}
                            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition shadow-2xs ${
                              isModified
                                ? "border-blue-400 bg-blue-50/60 dark:bg-blue-950/20"
                                : "border-slate-200 bg-white dark:bg-slate-900"
                            }`}
                          >
                            <div className="flex flex-col">
                              {onSaveBranches ? (
                                <input
                                  type="text"
                                  value={sec.name}
                                  onChange={(e) => updateSection(r.b, secIdx, { name: e.target.value })}
                                  className="w-28 rounded border border-transparent hover:border-slate-300 focus:border-primary px-1 py-0.5 text-[11px] font-bold text-slate-900 dark:text-slate-100 focus:outline-none"
                                />
                              ) : (
                                <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                                  {sec.name}
                                </span>
                              )}
                              <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                                PG Unit · ₹{r.rate.toLocaleString("en-IN")}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
                              <label className="flex flex-col items-end">
                                <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">Intake</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={sec.intake ?? ""}
                                  placeholder="60"
                                  disabled={!onSaveBranches}
                                  onChange={(e) => updateSection(r.b, secIdx, { intake: Math.max(0, Number(e.target.value)) })}
                                  className="w-14 rounded border bg-background px-1.5 py-0.5 text-right text-xs font-semibold tabular-nums focus:border-primary focus:outline-none"
                                />
                              </label>

                              <label className="flex flex-col items-end">
                                <span className="text-[9px] uppercase tracking-wider text-blue-700 dark:text-blue-300 font-bold">Joined</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={sec.joined ?? ""}
                                  placeholder="0"
                                  disabled={!onSaveBranches}
                                  onChange={(e) => updateSection(r.b, secIdx, { joined: Math.max(0, Number(e.target.value)) })}
                                  className="w-14 rounded border border-blue-400 bg-blue-50 dark:bg-blue-950/40 px-1.5 py-0.5 text-right text-xs font-bold text-blue-900 dark:text-blue-100 tabular-nums focus:border-primary focus:outline-none"
                                />
                              </label>

                              {onSaveBranches && sections.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeSection(r.b, secIdx)}
                                  className="text-slate-400 hover:text-destructive p-0.5 rounded transition self-end mb-0.5"
                                  title={`Remove ${sec.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}

                        {onSaveBranches && (
                          <button
                            type="button"
                            onClick={() => addSection(r.b)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-primary/60 bg-primary/5 px-3 py-2 text-xs font-bold text-primary hover:bg-primary/10 transition shadow-2xs"
                            title="Add next section (e.g. Section B or Section 2)"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add Section
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-right font-semibold tabular-nums text-muted-foreground">
                      {r.intake}
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <div className={`font-bold tabular-nums text-sm ${isModified ? "text-primary font-extrabold" : "text-foreground"}`}>
                        {r.joined}
                      </div>
                      <div className="text-[10px] text-muted-foreground">students</div>
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-muted-foreground font-semibold">₹</span>
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={r.rate}
                            onChange={(e) => setOverrides({ ...overrides, [r.k]: Math.max(0, Number(e.target.value)) })}
                            className={`w-24 rounded border bg-background px-2 py-1 text-right tabular-nums text-xs font-semibold focus:border-primary focus:outline-none ${
                              isRateModified ? "border-primary font-bold text-primary" : ""
                            }`}
                          />
                        </div>
                        <span className="text-[10px] text-muted-foreground">per section</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-right font-bold tabular-nums text-primary text-sm">
                      <div>₹{r.total.toLocaleString("en-IN")}</div>
                      <div className="text-[10px] font-normal text-muted-foreground">
                        {sections.length} sec × ₹{r.rate.toLocaleString("en-IN")}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-primary/5">
              <tr>
                <td className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Postgraduate Subtotal</td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">
                  {subSections} section{subSections > 1 ? "s" : ""} across {list.length} course{list.length > 1 ? "s" : ""}
                </td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-muted-foreground">{subIntake}</td>
                <td className="px-4 py-2.5 text-right font-bold tabular-nums text-foreground">{subJoined}</td>
                <td className="px-4 py-2.5 text-right text-xs text-muted-foreground font-medium">Section-wise</td>
                <td className="px-4 py-2.5 text-right font-bold tabular-nums text-primary">₹{subTotal.toLocaleString("en-IN")}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    );
  }

  const hasRateChanges = Object.keys(overrides).length > 0;
  const hasChanges = Object.keys(joinedEdits).length > 0 || Object.keys(sectionEdits).length > 0 || hasRateChanges;

  return (
    <section className="rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Affiliation Fees</h2>
        </div>
        <div className="flex items-center gap-2">
          {hasChanges && onSaveBranches && (
            <button onClick={handleSaveChanges} className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 shadow-2xs">
              <Save className="h-3.5 w-3.5" /> Save Changes
            </button>
          )}
          {((overrides && Object.keys(overrides).length > 0) || (joinedEdits && Object.keys(joinedEdits).length > 0) || (sectionEdits && Object.keys(sectionEdits).length > 0)) && (
            <button
              onClick={() => {
                setOverrides({});
                setJoinedEdits({});
                setSectionEdits({});
              }}
              className="rounded-md border px-3 py-1 text-xs hover:bg-accent"
            >
              Reset changes
            </button>
          )}
        </div>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        UG fees calculate per student, while PG affiliation fees are assessed section-wise (₹30,000 per 60-seat section).
        You can edit rates per student / section, adjust joined counts, and add or remove sections with live totals.
      </p>

      {renderUgGroup(ugRows, ugIntake, ugJoined, ugTotal)}
      {renderPgGroup(pgRows, pgIntake, pgJoined, pgTotal)}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat label="UG total (per student)" value={ugTotal} sub={`${ugJoined} joined (${ugIntake} intake) · ₹${ugRate.toLocaleString("en-IN")}/student`} />
        <Stat label="PG total (section-wise)" value={pgTotal} sub={`${pgSectionsTotal} section${pgSectionsTotal > 1 ? "s" : ""} · ${pgJoined} joined (${pgIntake} intake)`} />
        <Stat label="Grand total" value={grand} sub={`${ugJoined + pgJoined} joined (${ugIntake + pgIntake} intake)`} highlight />
      </div>
    </section>
  );
}

function Stat({ label, value, sub, highlight }: { label: string; value: number; sub: string; highlight?: boolean }) {
  return (
    <div className={`rounded-lg border p-4 ${highlight ? "bg-primary text-primary-foreground" : "bg-muted/40"}`}>
      <div className={`text-xs uppercase tracking-widest ${highlight ? "opacity-80" : "text-muted-foreground"}`}>{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">₹{value.toLocaleString("en-IN")}</div>
      <div className={`mt-0.5 text-xs ${highlight ? "opacity-80" : "text-muted-foreground"}`}>{sub}</div>
    </div>
  );
}

