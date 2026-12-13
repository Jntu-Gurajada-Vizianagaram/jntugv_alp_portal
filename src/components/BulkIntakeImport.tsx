import { useRef, useState } from "react";
import * as XLSX from "xlsx";
import { Upload, X, CheckCircle2, AlertCircle, Download, AlertTriangle, Wand2, FileSpreadsheet } from "lucide-react";
import { clearBranchOverride, validateBranches } from "@/lib/branchOverrides";
import { getEoaIntake } from "@/data/eoaRecords";
import { ACADEMIC_YEARS } from "@/lib/academicYear";
import type { Branch } from "@/lib/collegeStore";
import { bulkImportServer } from "@/lib/bulkImport";
import { useAuth } from "@/lib/authStore";

export function downloadIntakeTemplate(year: string) {
  const sample = [
    ["academic_year", "level", "course", "intake", "joined"],
    [year, "UG", "Computer Science and Engineering", 180, 178],
    [year, "UG", "Electronics and Communication Engineering", 180, 175],
    [year, "PG", "M.Tech Structural Engineering", 18, 15],
  ];
  const ws = XLSX.utils.aoa_to_sheet(sample);
  const newWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(newWb, ws, "Branches");
  XLSX.writeFile(newWb, "intake-template.xlsx");
}

type Row = {
  academic_year: string;
  level: string;
  course: string;
  intake: number | string;
  joined?: number | string;
};

export type ParsedRow = Row & {
  _row: number;
  _error?: string;
  _warning?: string;
};

type Props = {
  collegeCode: string;
  currentYear: string;
  existingBranches?: Branch[];
  onImported: (yearsAffected: string[]) => void;
};

function normalizeKey(k: string) {
  return k.toLowerCase().replace(/[\s_\-]+/g, "");
}

function pick<T extends object>(obj: T, keys: string[]): unknown {
  for (const k of Object.keys(obj)) {
    if (keys.includes(normalizeKey(k))) return (obj as Record<string, unknown>)[k];
  }
  return undefined;
}

export function validateIntakeRow(r: Row, index: number): ParsedRow {
  const academic_year = String(r.academic_year ?? "").trim();
  const rawLevel = String(r.level ?? "").trim().toUpperCase();
  const level = rawLevel === "PG" ? "PG" : "UG";
  const course = String(r.course ?? "").trim();
  const intakeRaw = r.intake;
  const intake = intakeRaw === "" || intakeRaw === undefined ? NaN : Number(intakeRaw);

  const joinedRaw = r.joined;
  const joined = joinedRaw === "" || joinedRaw === undefined ? undefined : Number(joinedRaw);

  let error: string | undefined;
  let warning: string | undefined;

  if (!academic_year) {
    error = "Missing academic_year";
  } else if (!ACADEMIC_YEARS.includes(academic_year)) {
    error = `Unknown academic_year (${academic_year})`;
  } else if (!course) {
    error = "Missing course name";
  } else if (isNaN(intake) || intake < 0 || intake > 100000) {
    error = "Invalid intake number";
  }

  if (!error) {
    if (joined !== undefined && !isNaN(joined) && joined > intake) {
      warning = `Joined (${joined}) exceeds intake capacity (${intake})`;
    } else if (intake > 500) {
      warning = `Unusually large intake capacity (${intake})`;
    }
  }

  return {
    academic_year,
    level,
    course,
    intake: isNaN(intake) ? "" : intake,
    joined: joined !== undefined && !isNaN(joined) ? joined : "",
    _row: index + 2,
    _error: error,
    _warning: warning,
  };
}

function parseSheetRows(sheet: XLSX.WorkSheet): ParsedRow[] {
  const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  return records.map((r, i) => {
    const academic_year = String(pick(r, ["academicyear", "year", "ay"]) ?? "").trim();
    const level = String(pick(r, ["level", "program", "type", "levelugpg"]) ?? "").trim().toUpperCase();
    const course = String(pick(r, ["course", "branch", "name"]) ?? "").trim();
    const intakeRaw = pick(r, ["intake", "seats", "students"]);
    const joinedRaw = pick(r, ["joined", "admitted"]);

    return validateIntakeRow(
      {
        academic_year,
        level,
        course,
        intake: intakeRaw === "" || intakeRaw === undefined ? "" : Number(intakeRaw),
        joined: joinedRaw === "" || joinedRaw === undefined ? "" : Number(joinedRaw),
      },
      i
    );
  });
}

/** Detect best sheet by name pattern or header sniffing */
function detectBestSheetName(wb: XLSX.WorkBook): string {
  // 1. Name pattern
  const matched = wb.SheetNames.find((n) => /branch|course|intake/i.test(n));
  if (matched) return matched;

  // 2. Sniff headers
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });
    if (json.length > 0) {
      const first = json[0];
      const hasCourse = pick(first, ["course", "branch", "name"]) !== undefined;
      const hasIntake = pick(first, ["intake", "seats", "students"]) !== undefined;
      if (hasCourse || hasIntake) return sheetName;
    }
  }

  return wb.SheetNames[0] || "Sheet1";
}

export function BulkIntakeImport({ collegeCode, currentYear, existingBranches, onImported }: Props) {
  const [open, setOpen] = useState(false);
  const [wb, setWb] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>("");
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();

  async function handleFile(file: File) {
    setFileName(file.name);
    const buf = await file.arrayBuffer();
    const parsedWb = XLSX.read(buf, { type: "array" });
    setWb(parsedWb);
    setSheetNames(parsedWb.SheetNames);

    const bestSheet = detectBestSheetName(parsedWb);
    setActiveSheet(bestSheet);

    if (parsedWb.Sheets[bestSheet]) {
      setRows(parseSheetRows(parsedWb.Sheets[bestSheet]));
    }
  }

  function handleSheetChange(sheetName: string) {
    setActiveSheet(sheetName);
    if (wb && wb.Sheets[sheetName]) {
      setRows(parseSheetRows(wb.Sheets[sheetName]));
    }
  }

  function handleCellEdit(index: number, field: keyof Row, value: string) {
    const updated = [...rows];
    const target = { ...updated[index], [field]: value };
    updated[index] = validateIntakeRow(target, index);
    setRows(updated);
  }

  function autoFillMissingYears() {
    const updated = rows.map((r, i) => {
      if (!r.academic_year) {
        return validateIntakeRow({ ...r, academic_year: currentYear }, i);
      }
      return r;
    });
    setRows(updated);
  }

  const validRows = rows.filter((r) => !r._error);
  const errorRows = rows.filter((r) => r._error);
  const warningRows = rows.filter((r) => !r._error && r._warning);

  const yearGroups = validRows.reduce<Record<string, Branch[]>>((acc, r) => {
    const intakeNum = Number(r.intake) || 0;
    const joinedNum = r.joined !== "" && r.joined !== undefined ? Number(r.joined) : undefined;
    (acc[r.academic_year] ||= []).push({
      level: (r.level === "PG" ? "PG" : "UG") as "UG" | "PG",
      course: r.course,
      intake: intakeNum,
      joined: joinedNum,
    });
    return acc;
  }, {});

  async function apply() {
    const affected: string[] = [];
    const branchesToUpdate: { collegeCode: string; academicYear: string; branches: Branch[] }[] = [];

    for (const [year, list] of Object.entries(yearGroups)) {
      const { branches: validatedImported, errors } = validateBranches(list);
      if (Object.keys(errors).length === 0) {
        const eoa = getEoaIntake(collegeCode, year);
        const baseList = eoa || existingBranches || [];

        const merged: Branch[] = (baseList as Branch[]).map((b: Branch) => ({ ...b }));
        validatedImported.forEach((imp) => {
          const idx = merged.findIndex(
            (b) => b.level === imp.level && b.course.trim().toLowerCase() === imp.course.trim().toLowerCase()
          );
          if (idx >= 0) {
            merged[idx] = {
              ...merged[idx],
              intake: imp.intake,
              joined: imp.joined !== undefined ? imp.joined : merged[idx].joined,
              joined_y1: imp.joined_y1 !== undefined ? imp.joined_y1 : merged[idx].joined_y1,
              joined_y2: imp.joined_y2 !== undefined ? imp.joined_y2 : merged[idx].joined_y2,
              joined_y3: imp.joined_y3 !== undefined ? imp.joined_y3 : merged[idx].joined_y3,
              joined_y4: imp.joined_y4 !== undefined ? imp.joined_y4 : merged[idx].joined_y4,
              isUpdated: true,
            };
          } else {
            merged.push({ ...imp, isUpdated: true });
          }
        });

        clearBranchOverride(collegeCode, year);
        branchesToUpdate.push({
          collegeCode,
          academicYear: year,
          branches: merged.map((b) => ({ ...b, academicYear: year })),
        });
        affected.push(year);
      }
    }

    if (branchesToUpdate.length > 0) {
      await bulkImportServer({
        data: {
          userId: user?.id || collegeCode,
          commitMessage: `Bulk intake import for AY ${affected.join(", ")}`,
          collegesToUpdate: [],
          branchesToUpdate,
          feesToUpdate: [],
          affectedColleges: [collegeCode],
        },
      });
    }

    onImported(affected);
    setOpen(false);
    resetState();
  }

  function resetState() {
    setRows([]);
    setFileName("");
    setWb(null);
    setSheetNames([]);
    setActiveSheet("");
    if (inputRef.current) inputRef.current.value = "";
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-accent shadow-sm transition"
      >
        <Upload className="h-3.5 w-3.5 text-primary" /> Bulk import intake
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in" onClick={() => { setOpen(false); resetState(); }}>
      <div className="w-full max-w-4xl rounded-xl border bg-card p-6 shadow-2xl flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between border-b pb-3">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2 text-foreground">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              Bulk Import Course Intake & Admitted Data
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Columns: <code className="rounded bg-muted px-1">academic_year, level, course, intake, joined</code>.
              Each academic year is saved as a separate override.
            </p>
          </div>
          <button onClick={() => { setOpen(false); resetState(); }} className="rounded-lg p-1 text-muted-foreground hover:text-foreground hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Toolbar Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-muted/40 p-3 rounded-lg border">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
            <button
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/95 shadow-sm"
            >
              <Upload className="h-4 w-4" /> Choose Excel File
            </button>
            <button
              onClick={() => downloadIntakeTemplate(currentYear)}
              className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3.5 py-2 text-xs font-medium hover:bg-accent"
            >
              <Download className="h-4 w-4" /> Template
            </button>

            {sheetNames.length > 1 && (
              <div className="flex items-center gap-1.5 ml-2 border-l pl-3">
                <span className="text-xs font-semibold text-muted-foreground">Sheet:</span>
                <select
                  value={activeSheet}
                  onChange={(e) => handleSheetChange(e.target.value)}
                  className="rounded-md border bg-background px-2 py-1 text-xs font-semibold text-primary outline-none"
                >
                  {sheetNames.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {fileName && <span className="text-xs font-medium text-primary truncate max-w-[220px]">{fileName}</span>}
        </div>

        {/* Status Summary Banners & Actions */}
        {rows.length > 0 && (
          <div className="mt-4 space-y-3 flex-1 flex flex-col min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-600">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {validRows.length} Valid
                </span>
                {warningRows.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-600">
                    <AlertTriangle className="h-3.5 w-3.5" /> {warningRows.length} Warnings
                  </span>
                )}
                {errorRows.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-destructive/15 px-2.5 py-1 font-semibold text-destructive">
                    <AlertCircle className="h-3.5 w-3.5" /> {errorRows.length} Errors
                  </span>
                )}
                <span className="text-muted-foreground ml-1">
                  Years found: <strong>{Object.keys(yearGroups).join(", ") || "None"}</strong>
                </span>
              </div>

              {errorRows.some((r) => r._error?.includes("academic_year")) && (
                <button
                  onClick={autoFillMissingYears}
                  className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 font-semibold text-amber-700 hover:bg-amber-500/20 transition"
                  title={`Auto-fill missing academic_year values with ${currentYear}`}
                >
                  <Wand2 className="h-3.5 w-3.5" /> Auto-fill Missing Years ({currentYear})
                </button>
              )}
            </div>

            {/* Editable Preview Table */}
            <div className="flex-1 overflow-auto rounded-lg border max-h-[45vh]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-muted/90 text-left uppercase tracking-wider text-muted-foreground font-semibold z-10 backdrop-blur">
                  <tr>
                    <th className="px-3 py-2 w-12">#</th>
                    <th className="px-3 py-2">Academic Year</th>
                    <th className="px-3 py-2 w-20">Level</th>
                    <th className="px-3 py-2">Course Name</th>
                    <th className="px-3 py-2 w-24 text-right">Intake</th>
                    <th className="px-3 py-2 w-24 text-right">Joined</th>
                    <th className="px-3 py-2">Validation Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((r, i) => (
                    <tr
                      key={i}
                      className={
                        r._error ? "bg-destructive/10" : r._warning ? "bg-amber-500/10" : "hover:bg-muted/10"
                      }
                    >
                      <td className="px-3 py-1.5 font-mono text-muted-foreground">{r._row}</td>
                      
                      {/* Academic Year Editable Cell */}
                      <td className="px-2 py-1">
                        <input
                          type="text"
                          value={r.academic_year}
                          onChange={(e) => handleCellEdit(i, "academic_year", e.target.value)}
                          placeholder="e.g. 2024-25"
                          className="w-full rounded border bg-background px-2 py-1 font-medium text-foreground outline-none focus:ring-1 focus:ring-primary"
                        />
                      </td>

                      {/* Level Editable Cell */}
                      <td className="px-2 py-1">
                        <select
                          value={r.level}
                          onChange={(e) => handleCellEdit(i, "level", e.target.value)}
                          className="w-full rounded border bg-background px-1 py-1 font-medium text-foreground outline-none focus:ring-1 focus:ring-primary"
                        >
                          <option value="UG">UG</option>
                          <option value="PG">PG</option>
                        </select>
                      </td>

                      {/* Course Editable Cell */}
                      <td className="px-2 py-1">
                        <input
                          type="text"
                          value={r.course}
                          onChange={(e) => handleCellEdit(i, "course", e.target.value)}
                          placeholder="Course name"
                          className="w-full rounded border bg-background px-2 py-1 font-medium text-foreground outline-none focus:ring-1 focus:ring-primary"
                        />
                      </td>

                      {/* Intake Editable Cell */}
                      <td className="px-2 py-1">
                        <input
                          type="number"
                          value={r.intake}
                          onChange={(e) => handleCellEdit(i, "intake", e.target.value)}
                          placeholder="0"
                          className="w-full rounded border bg-background px-2 py-1 text-right font-mono font-medium text-foreground outline-none focus:ring-1 focus:ring-primary"
                        />
                      </td>

                      {/* Joined Editable Cell */}
                      <td className="px-2 py-1">
                        <input
                          type="number"
                          value={r.joined ?? ""}
                          onChange={(e) => handleCellEdit(i, "joined", e.target.value)}
                          placeholder="0"
                          className="w-full rounded border bg-background px-2 py-1 text-right font-mono font-medium text-foreground outline-none focus:ring-1 focus:ring-primary"
                        />
                      </td>

                      {/* Validation Status Badge */}
                      <td className="px-3 py-1.5">
                        {r._error ? (
                          <span className="font-semibold text-destructive flex items-center gap-1">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {r._error}
                          </span>
                        ) : r._warning ? (
                          <span className="font-semibold text-amber-600 flex items-center gap-1">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {r._warning}
                          </span>
                        ) : (
                          <span className="font-semibold text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> Ready
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer buttons */}
            <div className="mt-4 flex items-center justify-between border-t pt-3">
              <span className="text-xs text-muted-foreground">
                Tip: You can edit row fields directly in the preview table before applying.
              </span>

              <div className="flex gap-2">
                <button
                  onClick={resetState}
                  className="rounded-md border px-3.5 py-2 text-xs font-semibold hover:bg-accent"
                >
                  Clear File
                </button>
                <button
                  onClick={apply}
                  disabled={validRows.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/95 shadow-sm disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" /> Apply {validRows.length} Valid Rows
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
