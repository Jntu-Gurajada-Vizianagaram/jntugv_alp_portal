import { useRef, useState } from "react";
import { 
  Upload, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Download, 
  FileSpreadsheet, 
  AlertTriangle, 
  ArrowRight,
  Info
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/authStore";
import { bulkImportServer } from "@/lib/bulkImport";
import { getBranchOverride, setBranchOverride, clearBranchOverride } from "@/lib/branchOverrides";
import { ACADEMIC_YEARS } from "@/lib/academicYear";
import { 
  parseExcelImportFile, 
  computeExcelDiff, 
  generateExcelTemplate, 
  type ExcelImportDiff, 
  type ParseResult,
  type ParsedCollegeRow, 
  type ParsedBranchRow, 
  type ParsedFeeRow 
} from "@/lib/excelParser";
import type { College, Branch, FeeRow } from "@/lib/collegeStore";

interface Props {
  scope: "all" | "single";
  collegeCode?: string; // required for scope "single"
  colleges: College[];
  // For single college page: updates the parent draft state
  onApplyToEditor?: (data: {
    collegeInfo: Partial<Omit<College, "branches" | "fees">>;
    branches: Branch[]; // for current academic year
    fees: FeeRow[]; // merged fees list
    otherBranches: { year: string; branches: Branch[] }[]; // other years to persist
  }) => void;
  // For homepage: triggers reload/refetch
  onApplied?: () => void;
  currentYear?: string; // active academic year (optional)
}

type TabType = "summary" | "colleges" | "branches" | "fees" | "errors";

export function BulkExcelImportModal({ 
  scope, 
  collegeCode, 
  colleges, 
  onApplyToEditor, 
  onApplied,
  currentYear = "2025-26"
}: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState("");
  const [parsedData, setParsedData] = useState<ParseResult | null>(null);
  const [noSheetsWarning, setNoSheetsWarning] = useState<string | null>(null);
  const [diff, setDiff] = useState<ExcelImportDiff | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>("summary");
  const [commitMessage, setCommitMessage] = useState("");

  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper to fetch branches for diff / template
  const getBranchesForYear = (code: string, year: string): Branch[] => {
    const col = colleges.find((x) => x.code === code);
    if (!col) return [];
    if (year === "2025-26") return col.branches || [];
    return getBranchOverride(code, year) || [];
  };

  async function handleFile(file: File) {
    setLoading(true);
    setFileName(file.name);
    setNoSheetsWarning(null);
    try {
      const parsed = await parseExcelImportFile(file);
      
      // Warn if no sheets were recognized
      const { sheetsFound } = parsed;
      if (!sheetsFound.colleges && !sheetsFound.branches && !sheetsFound.fees) {
        const msg = `No recognizable sheets found in "${file.name}". Expected sheets named Colleges, Branches/Courses, and Fees. Found sheets: ${parsed.sheetNames.join(", ") || "(none)"}. Please use the Download Template button to get a correctly formatted file.`;
        setNoSheetsWarning(msg);
        toast.warning("No data sheets recognized in the uploaded file. Use Download Template for the correct format.");
        setLoading(false);
        setParsedData(null);
        setDiff(null);
        // Reset file input so the same file can be re-uploaded
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      // Compute the diff
      const calculatedDiff = computeExcelDiff(
        parsed, 
        { colleges, getBranchesForYear },
        scope === "single" ? collegeCode : undefined
      );

      setParsedData(parsed);
      setDiff(calculatedDiff);
      setLoading(false);
      setActiveTab(calculatedDiff.hasErrors ? "errors" : "summary");
    } catch (err: any) {
      console.error("Excel parse error:", err);
      toast.error(`Failed to parse Excel file: ${err?.message || "Check file format."}`);  
      setLoading(false);
      setFileName("");
      setParsedData(null);
      setDiff(null);
      setNoSheetsWarning(null);
      // Reset file input so the same file can be re-uploaded
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleDownload() {
    try {
      if (!colleges || colleges.length === 0) {
        toast.error("No college data available yet. Please wait for data to load.");
        return;
      }
      generateExcelTemplate(colleges, getBranchesForYear, scope === "single" ? collegeCode : undefined);
      toast.success("Excel template downloaded.");
    } catch (err: any) {
      console.error("Template download error:", err);
      toast.error(`Failed to generate Excel template: ${err?.message || "Unknown error"}`);
    }
  }

  const applyChanges = async () => {
    if (!diff || diff.hasErrors) return;

    if (scope === "all") {
      if (!commitMessage.trim()) {
        toast.error("Commit message is required for saving to database.");
        return;
      }
      setLoading(true);
      try {
        // Prepare DB updates
        const collegesToUpdate = diff.colleges
          .filter((c) => c.status === "modified")
          .map((c) => {
            const rawRow = parsedData!.colleges.find((x) => x.college_code === c.code)!;
            const patch: any = {};
            if (rawRow.name !== undefined) patch.name = rawRow.name;
            if (rawRow.district !== undefined) patch.district = rawRow.district;
            if (rawRow.established_year !== undefined) patch.year = rawRow.established_year;
            if (rawRow.type !== undefined) patch.type = rawRow.type;
            if (rawRow.category !== undefined) patch.category = rawRow.category;
            if (rawRow.programme !== undefined) patch.programme = rawRow.programme;
            if (rawRow.website !== undefined) patch.website = rawRow.website;
            if (rawRow.naac_grade !== undefined) patch.naac = rawRow.naac_grade;
            if (rawRow.contact_email !== undefined) patch.email = rawRow.contact_email;
            return { code: c.code, patch };
          });

        // Group branches by college + year for database update
        const branchGroups = new Map<string, Branch[]>(); // key: "code::year"

        parsedData!.branches.forEach((b) => {
          const key = `${b.college_code}::${b.academic_year}`;
          if (!branchGroups.has(key)) branchGroups.set(key, []);
          branchGroups.get(key)!.push({
            level: b.level,
            course: b.course,
            intake: b.intake,
            joined: b.joined,
            joined_y1: b.joined_y1,
            joined_y2: b.joined_y2,
            joined_y3: b.joined_y3,
            joined_y4: b.joined_y4,
            academicYear: b.academic_year,
          });
        });

        const branchesToUpdate = Array.from(branchGroups.entries()).map(([key, list]) => {
          const [cCode, yr] = key.split("::");
          return {
            collegeCode: cCode,
            academicYear: yr,
            branches: list,
          };
        });

        // Group fees by college + year
        const feeGroups = new Map<string, FeeRow[]>(); // collegeCode::year -> fees
        parsedData!.fees.forEach((f) => {
          const key = `${f.college_code}::${f.academic_year}`;
          if (!feeGroups.has(key)) feeGroups.set(key, []);
          feeGroups.get(key)!.push({
            sno: f.sno,
            description: f.description,
            category: f.category,
            feeAmount: f.fee_amount,
            totalDemand: f.total_demand,
            totalCollection: f.total_collection,
            totalDue: f.total_due,
            dateOfCredit: f.date_of_credit,
            paymentRef: f.payment_ref,
            academicYear: f.academic_year,
          });
        });

        const feesToUpdate = Array.from(feeGroups.entries()).map(([key, list]) => {
          const [cCode, yr] = key.split("::");
          return {
            collegeCode: cCode,
            academicYear: yr,
            fees: list,
          };
        });

        // Determine unique list of affected colleges
        const affected = new Set<string>();
        diff.colleges.filter((c) => c.status === "modified").forEach((c) => affected.add(c.code));
        diff.branches.filter((b) => b.status !== "unchanged").forEach((b) => affected.add(b.collegeCode));
        diff.fees.filter((f) => f.status !== "unchanged").forEach((f) => affected.add(f.collegeCode));

        await bulkImportServer({
          data: {
            userId: user?.id || "superadmin",
            commitMessage: commitMessage.trim(),
            collegesToUpdate,
            branchesToUpdate,
            feesToUpdate,
            affectedColleges: Array.from(affected),
          },
        });

        // Clear stale local overrides since DB has been updated
        affected.forEach((cCode) => {
          ACADEMIC_YEARS.forEach((yr) => clearBranchOverride(cCode, yr));
        });

        toast.success(`Bulk Excel import completed successfully! Affected colleges: ${affected.size}`);
        setOpen(false);
        resetState();
        if (onApplied) onApplied();
      } catch (err) {
        toast.error("Failed to commit import to database.");
      } finally {
        setLoading(false);
      }
    } else {
      // scope: single college. Load details into editor draft
      if (!onApplyToEditor || !collegeCode) return;

      const singleCollegeDiff = diff.colleges.find((c) => c.code === collegeCode);
      const rawCollegeRow = parsedData!.colleges.find((x) => x.college_code === collegeCode);
      
      const collegeInfo: Partial<Omit<College, "branches" | "fees">> = {};
      if (rawCollegeRow) {
        if (rawCollegeRow.name !== undefined) collegeInfo.name = rawCollegeRow.name;
        if (rawCollegeRow.district !== undefined) collegeInfo.district = rawCollegeRow.district;
        if (rawCollegeRow.established_year !== undefined) collegeInfo.year = rawCollegeRow.established_year;
        if (rawCollegeRow.type !== undefined) collegeInfo.type = rawCollegeRow.type;
        if (rawCollegeRow.category !== undefined) collegeInfo.category = rawCollegeRow.category;
        if (rawCollegeRow.programme !== undefined) collegeInfo.programme = rawCollegeRow.programme;
        if (rawCollegeRow.website !== undefined) collegeInfo.website = rawCollegeRow.website;
        if (rawCollegeRow.naac_grade !== undefined) collegeInfo.naac = rawCollegeRow.naac_grade;
        if (rawCollegeRow.contact_email !== undefined) collegeInfo.email = rawCollegeRow.contact_email;
      }

      // Filter branches for the current year
      const activeBranches = parsedData!.branches
        .filter((b) => b.college_code === collegeCode && b.academic_year === currentYear)
        .map((b) => ({
          level: b.level,
          course: b.course,
          intake: b.intake,
          joined: b.joined,
          joined_y1: b.joined_y1,
          joined_y2: b.joined_y2,
          joined_y3: b.joined_y3,
          joined_y4: b.joined_y4,
        }));

      // Gather branches for other years to update in localStorage overrides
      const otherBranches = parsedData!.branches
        .filter((b) => b.college_code === collegeCode && b.academic_year !== currentYear);
      
      const otherYearsGroups = new Map<string, Branch[]>();
      otherBranches.forEach((b) => {
        if (!otherYearsGroups.has(b.academic_year)) otherYearsGroups.set(b.academic_year, []);
        otherYearsGroups.get(b.academic_year)!.push({
          level: b.level,
          course: b.course,
          intake: b.intake,
          joined: b.joined,
          joined_y1: b.joined_y1,
          joined_y2: b.joined_y2,
          joined_y3: b.joined_y3,
          joined_y4: b.joined_y4,
        });
      });

      const otherYearsList = Array.from(otherYearsGroups.entries()).map(([yr, list]) => ({
        year: yr,
        branches: list,
      }));

      // Merge fees. The imported fees REPLACE all existing fees in the draft for the academic years in the import.
      const currentCollege = colleges.find((x) => x.code === collegeCode);
      const existingFees = currentCollege?.fees || [];
      const importedFees = parsedData!.fees.filter((f) => f.college_code === collegeCode);
      
      const importedYears = new Set<string>();
      importedFees.forEach((f) => importedYears.add(f.academic_year));

      // Keep existing fees for years NOT in the import, and merge the new ones
      const mergedFees: FeeRow[] = [
        ...existingFees.filter((f) => f.academicYear && !importedYears.has(f.academicYear)),
        ...importedFees.map((f) => ({
          sno: f.sno,
          description: f.description,
          category: f.category,
          feeAmount: f.fee_amount,
          totalDemand: f.total_demand,
          totalCollection: f.total_collection,
          totalDue: f.total_due,
          dateOfCredit: f.date_of_credit,
          paymentRef: f.payment_ref,
          academicYear: f.academic_year,
        }))
      ];

      onApplyToEditor({
        collegeInfo,
        branches: activeBranches,
        fees: mergedFees,
        otherBranches: otherYearsList,
      });

      toast.info("Excel details loaded into editor! Please review changes and click Save to confirm.");
      setOpen(false);
      resetState();
    }
  };

  const resetState = () => {
    setFileName("");
    setParsedData(null);
    setDiff(null);
    setCommitMessage("");
    setActiveTab("summary");
    setNoSheetsWarning(null);
    // Reset file input so re-uploading the same file works
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const collegeDiffs = diff?.colleges || [];
  const branchDiffs = diff?.branches || [];
  const feeDiffs = diff?.fees || [];

  const modifiedColleges = collegeDiffs.filter((c) => c.status === "modified");
  const modifiedBranches = branchDiffs.filter((b) => b.status !== "unchanged");
  const modifiedFees = feeDiffs.filter((f) => f.status !== "unchanged");

  const errorsList: { sheet: string; row: number; error: string }[] = [];
  parsedData?.colleges.filter((r) => r._error).forEach((r) => errorsList.push({ sheet: "Colleges", row: r._row, error: r._error! }));
  parsedData?.branches.filter((r) => r._error).forEach((r) => errorsList.push({ sheet: "Branches", row: r._row, error: r._error! }));
  parsedData?.fees.filter((r) => r._error).forEach((r) => errorsList.push({ sheet: "Fees", row: r._row, error: r._error! }));

  // Add db errors
  collegeDiffs.filter((c) => c.status === "error").forEach((c) => errorsList.push({ sheet: "Colleges", row: 0, error: c.error! }));
  branchDiffs.filter((b) => b.status === "error").forEach((b) => errorsList.push({ sheet: "Branches", row: 0, error: b.error! }));
  feeDiffs.filter((f) => f.status === "error").forEach((f) => errorsList.push({ sheet: "Fees", row: 0, error: f.error! }));

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary/20 shadow-sm transition"
      >
        <Upload className="h-4 w-4" />
        Import Excel
      </button>

      {open && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in"
          onClick={() => { if (!loading) { setOpen(false); resetState(); } }}
        >
          <div 
            className="w-full max-w-5xl bg-card rounded-xl border border-border/80 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b px-6 py-4 bg-muted/30">
              <div>
                <h3 className="text-lg font-bold flex items-center gap-2 text-foreground">
                  <FileSpreadsheet className="h-5 w-5 text-primary" />
                  {scope === "all" ? "Bulk Import All Colleges" : "Import College Data"}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Upload an Excel sheet to parse details, courses/intakes, and fee transactions.
                </p>
              </div>
              <button 
                disabled={loading}
                onClick={() => { setOpen(false); resetState(); }} 
                className="rounded-lg p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              {/* File Upload Section */}
              <div className="flex flex-wrap items-center gap-3 bg-muted/40 border rounded-xl p-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                  }}
                  disabled={loading}
                />
                
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/95 shadow-sm transition disabled:opacity-50"
                >
                  <Upload className="h-4.5 w-4.5" />
                  Choose Excel File
                </button>

                <button
                  onClick={handleDownload}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-accent transition"
                >
                  <Download className="h-4.5 w-4.5" />
                  Download Template
                </button>

                {fileName && (
                  <div className="ml-2 flex items-center gap-2 bg-background border px-3 py-1.5 rounded-md text-xs font-medium text-foreground">
                    <span className="text-primary truncate max-w-[200px]">{fileName}</span>
                    {loading && <div className="h-3 w-3 rounded-full border-2 border-primary border-t-transparent animate-spin" />}
                  </div>
                )}
              </div>

              {/* Info alert when no file uploaded */}
              {!fileName && !loading && !noSheetsWarning && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 flex gap-3 text-sm text-primary">
                  <Info className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block">Instructions:</span>
                    <ul className="list-disc list-inside space-y-1 mt-1 text-xs text-primary/90">
                      <li>Use the <strong>Download Template</strong> button to obtain a correctly formatted spreadsheet containing current data.</li>
                      <li>Make your modifications directly in the spreadsheet and save.</li>
                      <li>Upload the spreadsheet here to preview changes before applying.</li>
                      {scope === "single" && (
                        <li>Any changes in other college codes will be automatically ignored to protect data scope.</li>
                      )}
                    </ul>
                  </div>
                </div>
              )}

              {/* Warning when no sheets recognized */}
              {noSheetsWarning && !loading && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 flex gap-3 text-sm text-amber-700">
                  <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">No Recognizable Data Found</span>
                    <span className="text-xs block mt-1">{noSheetsWarning}</span>
                  </div>
                </div>
              )}

              {/* Diff Preview Tabs & Contents */}
              {diff && !loading && (
                <div className="space-y-4">
                  {/* Tabs */}
                  <div className="flex border-b text-sm">
                    <button
                      onClick={() => setActiveTab("summary")}
                      className={`px-4 py-2 border-b-2 font-medium transition ${activeTab === "summary" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                    >
                      Summary ({modifiedColleges.length + modifiedBranches.length + modifiedFees.length} changes)
                    </button>
                    {collegeDiffs.length > 0 && (
                      <button
                        onClick={() => setActiveTab("colleges")}
                        className={`px-4 py-2 border-b-2 font-medium transition ${activeTab === "colleges" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                      >
                        Colleges ({modifiedColleges.length})
                      </button>
                    )}
                    {branchDiffs.length > 0 && (
                      <button
                        onClick={() => setActiveTab("branches")}
                        className={`px-4 py-2 border-b-2 font-medium transition ${activeTab === "branches" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                      >
                        Branches ({modifiedBranches.length})
                      </button>
                    )}
                    {feeDiffs.length > 0 && (
                      <button
                        onClick={() => setActiveTab("fees")}
                        className={`px-4 py-2 border-b-2 font-medium transition ${activeTab === "fees" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                      >
                        Fees ({modifiedFees.length})
                      </button>
                    )}
                    {errorsList.length > 0 && (
                      <button
                        onClick={() => setActiveTab("errors")}
                        className={`px-4 py-2 border-b-2 font-semibold transition text-destructive ${activeTab === "errors" ? "border-destructive bg-destructive/5" : "border-transparent hover:bg-destructive/5"}`}
                      >
                        Errors ({errorsList.length})
                      </button>
                    )}
                  </div>

                  {/* Tab Contents */}
                  <div className="min-h-[200px]">
                    
                    {/* Summary Tab */}
                    {activeTab === "summary" && (
                      <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-3">
                          <div className="border rounded-xl p-4 bg-muted/20">
                            <span className="text-xs uppercase font-semibold text-muted-foreground tracking-wider block">College Details</span>
                            <span className="text-2xl font-bold mt-1 block tabular-nums text-foreground">
                              {modifiedColleges.length}
                            </span>
                            <span className="text-xs text-muted-foreground mt-1 block">updated colleges</span>
                          </div>
                          <div className="border rounded-xl p-4 bg-muted/20">
                            <span className="text-xs uppercase font-semibold text-muted-foreground tracking-wider block">Courses & Intakes</span>
                            <span className="text-2xl font-bold mt-1 block tabular-nums text-foreground">
                              {modifiedBranches.length}
                            </span>
                            <span className="text-xs text-muted-foreground mt-1 block">added, modified, or deleted courses</span>
                          </div>
                          <div className="border rounded-xl p-4 bg-muted/20">
                            <span className="text-xs uppercase font-semibold text-muted-foreground tracking-wider block">Fees Records</span>
                            <span className="text-2xl font-bold mt-1 block tabular-nums text-foreground">
                              {modifiedFees.length}
                            </span>
                            <span className="text-xs text-muted-foreground mt-1 block">added, modified, or deleted fee rows</span>
                          </div>
                        </div>

                        {errorsList.length > 0 && (
                          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 flex gap-3 text-sm text-destructive">
                            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-bold block">Validation Errors Found:</span>
                              <span className="text-xs block mt-0.5">Please check the Errors tab. You cannot apply this import until all validation errors are resolved.</span>
                            </div>
                          </div>
                        )}

                        {errorsList.length === 0 && (
                          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 flex gap-3 text-sm text-emerald-600">
                            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-bold block">Data Verification Completed!</span>
                              <span className="text-xs block mt-0.5">Excel file successfully validated. No format issues found. Review detailed changes under other tabs before confirming.</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Colleges Tab */}
                    {activeTab === "colleges" && (
                      <div className="overflow-x-auto rounded-lg border">
                        <table className="w-full text-sm">
                          <thead className="bg-muted text-left text-xs uppercase tracking-wider text-muted-foreground">
                            <tr>
                              <th className="px-4 py-2.5">College</th>
                              <th className="px-4 py-2.5">Field</th>
                              <th className="px-4 py-2.5">Current Value</th>
                              <th className="px-4 py-2.5 w-6 text-center"></th>
                              <th className="px-4 py-2.5">New Value</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {modifiedColleges.map((c) => (
                              c.changes.map((ch, idx) => (
                                <tr key={`${c.code}-${idx}`} className="hover:bg-muted/10">
                                  {idx === 0 ? (
                                    <td className="px-4 py-3 font-semibold border-r" rowSpan={c.changes.length}>
                                      {c.name} <span className="text-xs text-muted-foreground font-mono font-normal">({c.code})</span>
                                    </td>
                                  ) : null}
                                  <td className="px-4 py-3 font-medium text-foreground">{ch.field}</td>
                                  <td className="px-4 py-3 text-muted-foreground">{ch.oldValue}</td>
                                  <td className="px-4 py-3 text-center text-muted-foreground">
                                    <ArrowRight className="inline h-3.5 w-3.5" />
                                  </td>
                                  <td className="px-4 py-3 font-semibold text-emerald-600 bg-emerald-500/5">{ch.newValue}</td>
                                </tr>
                              ))
                            ))}
                            {modifiedColleges.length === 0 && (
                              <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground italic">No college details changed.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Branches Tab */}
                    {activeTab === "branches" && (
                      <div className="overflow-x-auto rounded-lg border max-h-[50vh]">
                        <table className="w-full text-sm">
                          <thead className="bg-muted text-left text-xs uppercase tracking-wider text-muted-foreground sticky top-0 z-10">
                            <tr>
                              {scope === "all" && <th className="px-4 py-2.5">College</th>}
                              <th className="px-4 py-2.5">Year</th>
                              <th className="px-4 py-2.5">Level</th>
                              <th className="px-4 py-2.5">Course</th>
                              <th className="px-4 py-2.5 text-right">Intake (Old → New)</th>
                              <th className="px-4 py-2.5 text-right">Joined (Old → New)</th>
                              <th className="px-4 py-2.5 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {modifiedBranches.map((b, idx) => (
                              <tr key={idx} className="hover:bg-muted/10">
                                {scope === "all" && (
                                  <td className="px-4 py-3 font-semibold">
                                    {b.collegeCode}
                                  </td>
                                )}
                                <td className="px-4 py-3 font-medium">{b.academicYear}</td>
                                <td className="px-4 py-3 text-xs font-mono text-muted-foreground">{b.level}</td>
                                <td className="px-4 py-3 font-medium text-foreground">{b.course}</td>
                                <td className="px-4 py-3 text-right tabular-nums">
                                  {b.oldIntake === null ? "—" : b.oldIntake} → <span className="font-semibold text-foreground">{b.newIntake}</span>
                                </td>
                                <td className="px-4 py-3 text-right tabular-nums">
                                  {b.oldJoined === null ? "—" : b.oldJoined} → <span className="font-semibold text-foreground">{b.newJoined ?? "—"}</span>
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                    b.status === "added" ? "bg-emerald-500/15 text-emerald-600" :
                                    b.status === "deleted" ? "bg-destructive/15 text-destructive" :
                                    "bg-amber-500/15 text-amber-600"
                                  }`}>
                                    {b.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                            {modifiedBranches.length === 0 && (
                              <tr>
                                <td colSpan={scope === "all" ? 7 : 6} className="px-4 py-8 text-center text-muted-foreground italic">No branches data changed.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Fees Tab */}
                    {activeTab === "fees" && (
                      <div className="overflow-x-auto rounded-lg border max-h-[50vh]">
                        <table className="w-full text-sm">
                          <thead className="bg-muted text-left text-xs uppercase tracking-wider text-muted-foreground sticky top-0 z-10">
                            <tr>
                              {scope === "all" && <th className="px-4 py-2.5">College</th>}
                              <th className="px-4 py-2.5">Year</th>
                              <th className="px-4 py-2.5">Description</th>
                              <th className="px-4 py-2.5">Cat.</th>
                              <th className="px-4 py-2.5 text-right">Fee (Old → New)</th>
                              <th className="px-4 py-2.5 text-right">Demand (Old → New)</th>
                              <th className="px-4 py-2.5 text-right">Collection (Old → New)</th>
                              <th className="px-4 py-2.5 text-right">Due (Old → New)</th>
                              <th className="px-4 py-2.5">Date (Old → New)</th>
                              <th className="px-4 py-2.5 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {modifiedFees.map((f, idx) => (
                              <tr key={idx} className="hover:bg-muted/10">
                                {scope === "all" && (
                                  <td className="px-4 py-3 font-semibold">
                                    {f.collegeCode}
                                  </td>
                                )}
                                <td className="px-4 py-3 font-medium">{f.academicYear}</td>
                                <td className="px-4 py-3 font-medium text-foreground">{f.description}</td>
                                <td className="px-4 py-3 text-xs font-semibold text-muted-foreground">{f.category}</td>
                                <td className="px-4 py-3 text-right tabular-nums">
                                  ₹{f.oldAmount === null ? "—" : f.oldAmount.toLocaleString("en-IN")} → <span className="font-semibold text-foreground">₹{f.newAmount?.toLocaleString("en-IN") ?? "0"}</span>
                                </td>
                                <td className="px-4 py-3 text-right tabular-nums">
                                  ₹{f.oldDemand === null ? "—" : f.oldDemand.toLocaleString("en-IN")} → <span className="font-semibold text-foreground">₹{f.newDemand?.toLocaleString("en-IN") ?? "0"}</span>
                                </td>
                                <td className="px-4 py-3 text-right tabular-nums">
                                  ₹{f.oldCollection === null ? "—" : f.oldCollection.toLocaleString("en-IN")} → <span className="font-semibold text-foreground">₹{f.newCollection?.toLocaleString("en-IN") ?? "0"}</span>
                                </td>
                                <td className={`px-4 py-3 text-right tabular-nums ${(f.newDue ?? 0) > 0 ? "text-destructive" : ""}`}>
                                  ₹{f.oldDue === null ? "—" : f.oldDue.toLocaleString("en-IN")} → <span className="font-semibold">₹{f.newDue?.toLocaleString("en-IN") ?? "0"}</span>
                                </td>
                                <td className="px-4 py-3 text-xs text-muted-foreground">
                                  {f.oldDateOfCredit ? String(f.oldDateOfCredit) : "—"} → <span className="text-foreground">{f.newDateOfCredit ? String(f.newDateOfCredit) : "—"}</span>
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                    f.status === "added" ? "bg-emerald-500/15 text-emerald-600" :
                                    f.status === "deleted" ? "bg-destructive/15 text-destructive" :
                                    "bg-amber-500/15 text-amber-600"
                                  }`}>
                                    {f.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                            {modifiedFees.length === 0 && (
                              <tr>
                                <td colSpan={scope === "all" ? 10 : 9} className="px-4 py-8 text-center text-muted-foreground italic">No fees data changed.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Errors Tab */}
                    {activeTab === "errors" && (
                      <div className="border border-destructive/20 rounded-xl overflow-hidden">
                        <div className="bg-destructive/10 px-4 py-3 border-b border-destructive/20 text-destructive font-bold text-sm flex items-center gap-2">
                          <AlertTriangle className="h-4.5 w-4.5" />
                          Validation Failures list
                        </div>
                        <ul className="divide-y text-sm max-h-[40vh] overflow-y-auto">
                          {errorsList.map((err, idx) => (
                            <li key={idx} className="px-4 py-3 bg-destructive/5 hover:bg-destructive/10 flex items-start gap-3 text-destructive">
                              <span className="font-mono text-xs bg-destructive/10 px-2 py-0.5 rounded shrink-0">
                                {err.sheet} {err.row > 0 ? `Row ${err.row}` : ""}
                              </span>
                              <span>{err.error}</span>
                            </li>
                          ))}
                          {errorsList.length === 0 && (
                            <li className="px-4 py-6 text-center text-muted-foreground italic bg-background">No errors found! Ready to import.</li>
                          )}
                        </ul>
                      </div>
                    )}

                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="border-t px-6 py-4 bg-muted/30 flex flex-col sm:flex-row gap-4 items-center justify-between">
              
              {/* Left Side: Commit message prompt for database imports */}
              {scope === "all" && diff && !diff.hasErrors && (modifiedColleges.length + modifiedBranches.length + modifiedFees.length > 0) ? (
                <div className="w-full sm:flex-1 max-w-md">
                  <input
                    type="text"
                    className="w-full rounded-lg border bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary placeholder:text-muted-foreground"
                    placeholder="Provide a commit message (e.g. Bulk update UCS fees 2026-27...)"
                    value={commitMessage}
                    onChange={(e) => setCommitMessage(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
              ) : (
                <div className="hidden sm:block flex-1" />
              )}

              {/* Right Side: Action buttons */}
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => { setOpen(false); resetState(); }}
                  className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-accent transition"
                >
                  Cancel
                </button>
                
                {diff && !diff.hasErrors && (modifiedColleges.length + modifiedBranches.length + modifiedFees.length > 0) ? (
                  <button
                    type="button"
                    onClick={applyChanges}
                    disabled={loading || (scope === "all" && !commitMessage.trim())}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/95 shadow-sm transition disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <div className="h-3.5 w-3.5 rounded-full border-2 border-primary-foreground border-t-transparent animate-spin" />
                        Saving...
                      </>
                    ) : scope === "all" ? (
                      "Apply to Database"
                    ) : (
                      "Apply to Editor"
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="rounded-lg bg-muted px-5 py-2 text-sm font-semibold text-muted-foreground cursor-not-allowed border"
                  >
                    No Changes
                  </button>
                )}
              </div>

            </div>

          </div>
        </div>
      )}
    </>
  );
}
