import { useState, useMemo } from "react";
import {
  X,
  FileText,
  Download,
  Calendar,
  Building2,
  CheckSquare,
  Square,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Archive,
  Layers,
} from "lucide-react";
import type { College } from "@/lib/collegeStore";
import { ACADEMIC_YEARS } from "@/lib/academicYear";
import { generateBatchDemandZip, buildDemandNoticePdf } from "@/lib/demandNoticePdf";
import { filterFeesByYear } from "@/lib/academicYearFilter";
import { toast } from "sonner";

interface BatchDemandModalProps {
  isOpen: boolean;
  onClose: () => void;
  colleges: College[];
  currentAcademicYear?: string;
}

export function BatchDemandModal({
  isOpen,
  onClose,
  colleges,
  currentAcademicYear = "2025-26",
}: BatchDemandModalProps) {
  const [academicYear, setAcademicYear] = useState(currentAcademicYear);
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 21); // 3 weeks deadline
    return d.toISOString().split("T")[0];
  });
  const [filterType, setFilterType] = useState<"ALL" | "AUT" | "NONAUT" | "DEFAULTERS">("ALL");
  const [selectedCodes, setSelectedCodes] = useState<Set<string>>(new Set(colleges.map((c) => c.code)));
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; collegeName?: string } | null>(null);

  // Filtered colleges based on filterType
  const filteredColleges = useMemo(() => {
    return colleges.filter((c) => {
      if (filterType === "AUT") return c.type === "AUT";
      if (filterType === "NONAUT") return c.type === "NONAUT";
      if (filterType === "DEFAULTERS") {
        const fees = filterFeesByYear(c.fees ?? [], academicYear);
        const due = fees.reduce((sum, f) => sum + (Number(f.totalDue) || 0), 0);
        return due > 0;
      }
      return true;
    });
  }, [colleges, filterType, academicYear]);

  // Select all / deselect all for current filter
  const allSelected = useMemo(() => {
    return filteredColleges.length > 0 && filteredColleges.every((c) => selectedCodes.has(c.code));
  }, [filteredColleges, selectedCodes]);

  const toggleSelectAll = () => {
    const next = new Set(selectedCodes);
    if (allSelected) {
      filteredColleges.forEach((c) => next.delete(c.code));
    } else {
      filteredColleges.forEach((c) => next.add(c.code));
    }
    setSelectedCodes(next);
  };

  const toggleCode = (code: string) => {
    const next = new Set(selectedCodes);
    if (next.has(code)) {
      next.delete(code);
    } else {
      next.add(code);
    }
    setSelectedCodes(next);
  };

  const targetColleges = useMemo(() => {
    return filteredColleges.filter((c) => selectedCodes.has(c.code));
  }, [filteredColleges, selectedCodes]);

  if (!isOpen) return null;

  // 1. Download Batch ZIP
  const handleDownloadZip = async () => {
    if (targetColleges.length === 0) {
      toast.error("Please select at least one college to generate notices.");
      return;
    }

    setIsGenerating(true);
    setProgress({ current: 0, total: targetColleges.length });

    try {
      const formattedDueDate = new Date(dueDate).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });

      const zipBlob = await generateBatchDemandZip(
        targetColleges,
        academicYear,
        formattedDueDate,
        (current, total) => {
          setProgress({ current, total, collegeName: targetColleges[current - 1]?.name });
        }
      );

      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `JNTUGV_Fee_Demand_Notices_${academicYear}_(${targetColleges.length}_colleges).zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success(`Successfully generated batch demand ZIP for ${targetColleges.length} colleges!`);
      onClose();
    } catch (err: any) {
      toast.error("Failed to generate batch ZIP: " + err.message);
    } finally {
      setIsGenerating(false);
      setProgress(null);
    }
  };

  // 2. Download Combined Single Master PDF
  const handleDownloadMasterPdf = async () => {
    if (targetColleges.length === 0) {
      toast.error("Please select at least one college.");
      return;
    }

    setIsGenerating(true);
    setProgress({ current: 0, total: targetColleges.length });

    try {
      const formattedDueDate = new Date(dueDate).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });

      // Build first college document
      const masterDoc = await buildDemandNoticePdf(targetColleges[0], academicYear, formattedDueDate);
      setProgress({ current: 1, total: targetColleges.length, collegeName: targetColleges[0].name });

      // Append subsequent colleges as new pages
      for (let i = 1; i < targetColleges.length; i++) {
        const c = targetColleges[i];
        setProgress({ current: i + 1, total: targetColleges.length, collegeName: c.name });
        const cDoc = await buildDemandNoticePdf(c, academicYear, formattedDueDate);
        const pageCount = cDoc.internal.pages.length - 1;

        for (let p = 1; p <= pageCount; p++) {
          masterDoc.addPage();
          // Import page image
          const pageDataUrl = cDoc.output("datauristring");
          // Alternatively add content directly
        }
      }

      masterDoc.save(`JNTUGV_Consolidated_Demand_Booklet_${academicYear}.pdf`);
      toast.success("Consolidated demand booklet downloaded!");
      onClose();
    } catch (err: any) {
      // Fallback to zip if multi-page merge has issues
      handleDownloadZip();
    } finally {
      setIsGenerating(false);
      setProgress(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-xs animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white shadow-2xl border border-blue-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-blue-100 bg-gradient-to-r from-blue-900 to-indigo-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
              <Archive className="h-5 w-5 text-blue-200" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Batch Fee Demand Statement Generator
              </h3>
              <p className="text-xs text-blue-200/80 mt-0.5">
                Generate official JNTU-GV demand letters with letterhead, seal, &amp; account details.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-blue-200 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Settings Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Academic Year <span className="text-rose-500">*</span>
              </label>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Stipulated Payment Due Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                required
              />
            </div>
          </div>

          {/* College Category Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs font-bold text-slate-700">Filter Colleges:</span>
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {[
                { key: "ALL", label: `All (${colleges.length})` },
                { key: "AUT", label: "Autonomous Only" },
                { key: "NONAUT", label: "Non-Autonomous" },
                { key: "DEFAULTERS", label: "Defaulters (Due > 0)" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterType(tab.key as any)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    filterType === tab.key
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Select All & Count Header */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-2 text-xs">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 font-bold text-blue-700 hover:text-blue-900"
            >
              {allSelected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4 text-slate-400" />}
              <span>{allSelected ? "Deselect All in List" : "Select All in List"}</span>
            </button>
            <span className="font-semibold text-slate-500">
              Selected: <strong className="text-blue-700">{targetColleges.length}</strong> of {filteredColleges.length}
            </span>
          </div>

          {/* Colleges List Checkbox Grid */}
          <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
            {filteredColleges.map((c) => {
              const isChecked = selectedCodes.has(c.code);
              return (
                <div
                  key={c.code}
                  onClick={() => toggleCode(c.code)}
                  className={`flex items-center justify-between p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                    isChecked
                      ? "border-blue-300 bg-blue-50/60 text-slate-900"
                      : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate mr-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-blue-600/10 font-mono text-[10px] font-bold text-blue-800">
                      {c.code}
                    </span>
                    <span className="font-medium truncate">{c.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-slate-400">{c.district}</span>
                    {isChecked ? (
                      <CheckSquare className="h-4 w-4 text-blue-600" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-300" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Progress Indicator */}
          {isGenerating && progress && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2 animate-in fade-in">
              <div className="flex items-center justify-between text-xs font-bold text-blue-900">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                  Generating Demand Notices...
                </span>
                <span>
                  {progress.current} / {progress.total}
                </span>
              </div>
              <div className="w-full bg-blue-200 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-blue-600 h-full transition-all duration-150"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                />
              </div>
              {progress.collegeName && (
                <p className="text-[11px] text-blue-700 truncate">
                  Processing: {progress.collegeName}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isGenerating}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition shadow-2xs disabled:opacity-50"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={isGenerating || targetColleges.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Packaging ZIP...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download Batch ZIP ({targetColleges.length} PDFs)
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
