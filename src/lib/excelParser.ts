import * as XLSX from "xlsx";
import { ACADEMIC_YEARS } from "./academicYear";
import type { College, Branch, FeeRow } from "./collegeStore";

export function normalizeKey(k: string): string {
  return k.toLowerCase().replace(/[\s_\-]+/g, "");
}

export function canonicalizeCourseName(name: string): string {
  return (name ?? "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

export function pick(obj: any, keys: string[]): any {
  if (!obj || typeof obj !== "object") return undefined;
  for (const k of Object.keys(obj)) {
    if (keys.includes(normalizeKey(k))) return obj[k];
  }
  return undefined;
}

// ─── Parsed Types ────────────────────────────────────────────────────────────

export interface ParsedCollegeRow {
  college_code: string;
  name?: string;
  district?: string;
  established_year?: string;
  type?: "AUT" | "NONAUT";
  category?: "Engineering" | "Pharmacy";
  programme?: string;
  website?: string;
  naac_grade?: string;
  contact_email?: string;
  _row: number;
  _error?: string;
}

export interface ParsedBranchRow {
  college_code: string;
  academic_year: string;
  level: "UG" | "PG";
  course: string;
  intake: number;
  joined?: number;
  joined_y1?: number;
  joined_y2?: number;
  joined_y3?: number;
  joined_y4?: number;
  _row: number;
  _error?: string;
}

export interface ParsedFeeRow {
  college_code: string;
  academic_year: string;
  sno: number | null;
  description: string;
  category: string;
  fee_amount: number | null;
  total_demand: number | null;
  total_collection: number | null;
  total_due: number | null;
  date_of_credit: string | null;
  payment_ref: string | null;
  _row: number;
  _error?: string;
}

// ─── Comparison/Diff Types ───────────────────────────────────────────────────

export interface CollegeDiff {
  code: string;
  name: string;
  status: "added" | "modified" | "unchanged" | "error";
  error?: string;
  changes: {
    field: string;
    oldValue: string;
    newValue: string;
  }[];
}

export interface BranchDiff {
  collegeCode: string;
  academicYear: string;
  level: "UG" | "PG";
  course: string;
  status: "added" | "modified" | "deleted" | "unchanged" | "error";
  error?: string;
  oldIntake: number | null;
  newIntake: number;
  oldJoined: number | null;
  newJoined: number | null;
  oldJoinedY1?: number;
  newJoinedY1?: number;
  oldJoinedY2?: number;
  newJoinedY2?: number;
  oldJoinedY3?: number;
  newJoinedY3?: number;
  oldJoinedY4?: number;
  newJoinedY4?: number;
}

export interface FeeDiff {
  collegeCode: string;
  academicYear: string;
  description: string;
  category?: string;
  status: "added" | "modified" | "deleted" | "unchanged" | "error";
  error?: string;
  oldAmount: number | null;
  newAmount: number | null;
  oldDemand: number | null;
  newDemand: number | null;
  oldCollection: number | null;
  newCollection: number | null;
  oldDue: number | null;
  newDue: number | null;
  oldDateOfCredit: string | null;
  newDateOfCredit: string | null;
  oldPaymentRef: string | null;
  newPaymentRef: string | null;
}

export interface ExcelImportDiff {
  colleges: CollegeDiff[];
  branches: BranchDiff[];
  fees: FeeDiff[];
  hasErrors: boolean;
  errorCount: number;
}

// ─── Parsing Functions ───────────────────────────────────────────────────────

export function parseCollegeSheet(records: any[]): ParsedCollegeRow[] {
  return records.map((r, idx) => {
    const college_code = String(pick(r, ["collegecode", "code", "college"]) ?? "").trim().toUpperCase();
    const name = pick(r, ["name", "collegename", "title"]);
    const district = pick(r, ["district", "dist"]);
    const established_year = pick(r, ["establishedyear", "established", "year", "estyear"]);
    const rawType = String(pick(r, ["type", "auttype"]) ?? "").trim().toUpperCase();
    const type = rawType === "AUT" || rawType === "NONAUT" ? rawType : undefined;
    const rawCategory = String(pick(r, ["category", "stream"]) ?? "").trim();
    const category = 
      /pharm/i.test(rawCategory) ? "Pharmacy" : 
      /eng/i.test(rawCategory) ? "Engineering" : undefined;
    const programme = pick(r, ["programme", "program"]);
    const website = pick(r, ["website", "url", "site"]);
    const naac_grade = pick(r, ["naacgrade", "naac"]);
    const contact_email = pick(r, ["contactemail", "email", "principalemail", "mail"]);

    let error: string | undefined;
    if (!college_code) {
      error = "Missing college_code";
    } else if (rawType && !type) {
      error = `Invalid type '${rawType}' (must be AUT or NONAUT)`;
    } else if (rawCategory && !category) {
      error = `Invalid category '${rawCategory}' (must be Engineering or Pharmacy)`;
    }

    return {
      college_code,
      name: name ? String(name).trim() : undefined,
      district: district ? String(district).trim() : undefined,
      established_year: established_year ? String(established_year).trim() : undefined,
      type,
      category,
      programme: programme ? String(programme).trim() : undefined,
      website: website ? String(website).trim() : undefined,
      naac_grade: naac_grade ? String(naac_grade).trim() : undefined,
      contact_email: contact_email ? String(contact_email).trim() : undefined,
      _row: idx + 2,
      _error: error,
    };
  });
}

export function parseBranchSheet(records: any[]): ParsedBranchRow[] {
  return records.map((r, idx) => {
    const college_code = String(pick(r, ["collegecode", "code", "college"]) ?? "").trim().toUpperCase();
    const academic_year = String(pick(r, ["academicyear", "year", "ay"]) ?? "").trim();
    const rawLevel = String(pick(r, ["level", "programtype"]) ?? "").trim().toUpperCase();
    const level = rawLevel === "PG" ? "PG" : "UG";
    const course = String(pick(r, ["course", "branch", "name"]) ?? "").trim();
    
    const intakeRaw = pick(r, ["intake", "seats", "students"]);
    const intake = intakeRaw === "" || intakeRaw === undefined ? NaN : Number(intakeRaw);

    const joinedRaw = pick(r, ["joined", "admitted"]);
    const joined = joinedRaw === "" || joinedRaw === undefined ? undefined : Number(joinedRaw);

    const joined_y1 = pick(r, ["joinedy1", "y1"]);
    const joined_y2 = pick(r, ["joinedy2", "y2"]);
    const joined_y3 = pick(r, ["joinedy3", "y3"]);
    const joined_y4 = pick(r, ["joinedy4", "y4"]);

    let error: string | undefined;
    if (!college_code) error = "Missing college_code";
    else if (!academic_year) error = "Missing academic_year";
    else if (!ACADEMIC_YEARS.includes(academic_year)) error = `Invalid academic_year '${academic_year}'`;
    else if (!course) error = "Missing course name";
    else if (intakeRaw === undefined || intakeRaw === "") error = "Missing Intake column or value";
    else if (isNaN(intake) || intake < 0) error = "Intake must be a non-negative number";
    else if (joined !== undefined && (isNaN(joined) || joined < 0)) error = "Admitted count must be a non-negative number";
    else if (joined_y1 !== undefined && joined_y1 !== "" && (isNaN(Number(joined_y1)) || Number(joined_y1) < 0)) error = "Y1 Joined must be a non-negative number";
    else if (joined_y2 !== undefined && joined_y2 !== "" && (isNaN(Number(joined_y2)) || Number(joined_y2) < 0)) error = "Y2 Joined must be a non-negative number";
    else if (joined_y3 !== undefined && joined_y3 !== "" && (isNaN(Number(joined_y3)) || Number(joined_y3) < 0)) error = "Y3 Joined must be a non-negative number";
    else if (joined_y4 !== undefined && joined_y4 !== "" && (isNaN(Number(joined_y4)) || Number(joined_y4) < 0)) error = "Y4 Joined must be a non-negative number";

    return {
      college_code,
      academic_year,
      level,
      course,
      intake: isNaN(intake) ? 0 : intake,
      joined: joined !== undefined && !isNaN(joined) ? joined : undefined,
      joined_y1: joined_y1 !== undefined && joined_y1 !== "" && !isNaN(Number(joined_y1)) ? Number(joined_y1) : undefined,
      joined_y2: joined_y2 !== undefined && joined_y2 !== "" && !isNaN(Number(joined_y2)) ? Number(joined_y2) : undefined,
      joined_y3: joined_y3 !== undefined && joined_y3 !== "" && !isNaN(Number(joined_y3)) ? Number(joined_y3) : undefined,
      joined_y4: joined_y4 !== undefined && joined_y4 !== "" && !isNaN(Number(joined_y4)) ? Number(joined_y4) : undefined,
      _row: idx + 2,
      _error: error,
    };
  });
}

export function parseFeeSheet(records: any[]): ParsedFeeRow[] {
  return records.map((r, idx) => {
    const college_code = String(pick(r, ["collegecode", "code", "college"]) ?? "").trim().toUpperCase();
    const academic_year = String(pick(r, ["academicyear", "year", "ay"]) ?? "").trim();
    const snoRaw = pick(r, ["sno", "serialnumber"]);
    const sno = snoRaw === "" || snoRaw === undefined ? null : Number(snoRaw);
    const description = String(pick(r, ["description", "fee", "feetype"]) ?? "").trim();
    const category = String(pick(r, ["category", "feecategory", "type"]) ?? "ALL").trim().toUpperCase();
    
    const fee_amount = pick(r, ["feeamount", "fee", "amount"]);
    const total_demand = pick(r, ["totaldemand", "demand"]);
    const total_collection = pick(r, ["totalcollection", "collection"]);
    const total_due = pick(r, ["totaldue", "due"]);

    const date_of_credit = pick(r, ["dateofcredit", "date", "creditdate"]);
    const payment_ref = pick(r, ["paymentref", "ref", "paymentrefnumber", "transactionref"]);

    let error: string | undefined;
    if (!college_code) error = "Missing college_code";
    else if (!academic_year) error = "Missing academic_year";
    else if (!ACADEMIC_YEARS.includes(academic_year)) error = `Invalid academic_year '${academic_year}'`;
    else if (!description) error = "Missing fee description";
    else if (!["ALL", "AUT", "NONAUT"].includes(category)) error = `Category must be ALL, AUT, or NONAUT`;

    const cleanNumber = (val: any) => {
      if (val === "" || val === undefined || val === null) return null;
      const n = Number(val);
      return isNaN(n) ? null : n;
    };

    const numAmount = cleanNumber(fee_amount);
    const numDemand = cleanNumber(total_demand);
    const numCollection = cleanNumber(total_collection);
    
    // Auto-calc due if not provided
    let numDue = cleanNumber(total_due);
    if (numDue === null && numDemand !== null && numCollection !== null) {
      numDue = numDemand - numCollection;
    }

    return {
      college_code,
      academic_year,
      sno: sno !== null && !isNaN(sno) ? sno : null,
      description,
      category,
      fee_amount: numAmount,
      total_demand: numDemand,
      total_collection: numCollection,
      total_due: numDue,
      date_of_credit: date_of_credit ? String(date_of_credit).trim() : null,
      payment_ref: payment_ref ? String(payment_ref).trim() : null,
      _row: idx + 2,
      _error: error,
    };
  });
}

// ─── Diff Computation ────────────────────────────────────────────────────────

interface CompareContext {
  colleges: College[];
  getBranchesForYear: (code: string, year: string) => Branch[];
}

export function computeExcelDiff(
  excelData: {
    colleges: ParsedCollegeRow[];
    branches: ParsedBranchRow[];
    fees: ParsedFeeRow[];
  },
  context: CompareContext,
  limitToCollegeCode?: string
): ExcelImportDiff {
  const colleges: CollegeDiff[] = [];
  const branches: BranchDiff[] = [];
  const fees: FeeDiff[] = [];
  let errorCount = 0;

  const dbColleges = new Map<string, College>();
  context.colleges.forEach((c) => dbColleges.set(c.code, c));

  // 1. Process Colleges Sheet
  excelData.colleges.forEach((row) => {
    if (limitToCollegeCode && row.college_code !== limitToCollegeCode) {
      // Skip row if it doesn't belong to the limited college
      return;
    }

    if (row._error) {
      errorCount++;
      colleges.push({
        code: row.college_code,
        name: row.name || "Unknown",
        status: "error",
        error: row._error,
        changes: [],
      });
      return;
    }

    const dbCollege = dbColleges.get(row.college_code);
    if (!dbCollege) {
      errorCount++;
      colleges.push({
        code: row.college_code,
        name: row.name || "Unknown",
        status: "error",
        error: `College with code '${row.college_code}' not found in database (New colleges cannot be created).`,
        changes: [],
      });
      return;
    }

    // Compare fields
    const changes: { field: string; oldValue: string; newValue: string }[] = [];
    const checkChange = (field: string, oldVal: any, newVal: any) => {
      if (newVal !== undefined && String(oldVal ?? "").trim() !== String(newVal ?? "").trim()) {
        changes.push({
          field,
          oldValue: String(oldVal ?? "—"),
          newValue: String(newVal),
        });
      }
    };

    checkChange("Name", dbCollege.name, row.name);
    checkChange("District", dbCollege.district, row.district);
    checkChange("Est. Year", dbCollege.year, row.established_year);
    checkChange("Type (AUT/NONAUT)", dbCollege.type, row.type);
    checkChange("Category (Stream)", dbCollege.category, row.category);
    checkChange("Programme", dbCollege.programme, row.programme);
    checkChange("Website", dbCollege.website, row.website);
    checkChange("NAAC Grade", dbCollege.naac, row.naac_grade);
    checkChange("Contact Email", dbCollege.email, row.contact_email);

    colleges.push({
      code: row.college_code,
      name: dbCollege.name,
      status: changes.length > 0 ? "modified" : "unchanged",
      changes,
    });
  });

  // Helper to get branches from context
  const getExistingBranches = (code: string, year: string): Branch[] => {
    return context.getBranchesForYear(code, year);
  };

  // Helper to get fees from context
  const getExistingFees = (code: string, year: string): FeeRow[] => {
    const col = dbColleges.get(code);
    if (!col) return [];
    // Filter fees by year
    return (col.fees ?? []).filter((f) => f.academicYear === year);
  };

  // Group branch rows by college + year to identify added/updated/deleted
  const branchImportGroups = new Map<string, ParsedBranchRow[]>();
  excelData.branches.forEach((row) => {
    if (limitToCollegeCode && row.college_code !== limitToCollegeCode) return;
    const key = `${row.college_code}::${row.academic_year}`;
    if (!branchImportGroups.has(key)) branchImportGroups.set(key, []);
    branchImportGroups.get(key)!.push(row);
  });

  // Calculate branch differences
  // For each college + year combination present in import
  branchImportGroups.forEach((rows, key) => {
    const [code, year] = key.split("::");
    const dbCollege = dbColleges.get(code);
    if (!dbCollege) {
      rows.forEach((r) => {
        errorCount++;
        branches.push({
          collegeCode: code,
          academicYear: year,
          level: r.level,
          course: r.course,
          status: "error",
          error: `College code '${code}' not found in database.`,
          oldIntake: null,
          newIntake: r.intake,
          oldJoined: null,
          newJoined: r.joined ?? null,
        });
      });
      return;
    }

    // Fetch existing branches for this year
    const existing = getExistingBranches(code, year);
    const existingMap = new Map<string, Branch>();
    existing.forEach((b) => existingMap.set(`${b.level}::${canonicalizeCourseName(b.course)}`, b));

    const importedKeys = new Set<string>();

    rows.forEach((r) => {
      if (r._error) {
        errorCount++;
        branches.push({
          collegeCode: code,
          academicYear: year,
          level: r.level,
          course: r.course,
          status: "error",
          error: r._error,
          oldIntake: null,
          newIntake: r.intake,
          oldJoined: null,
          newJoined: r.joined ?? null,
        });
        return;
      }

      const matchKey = `${r.level}::${canonicalizeCourseName(r.course)}`;
      importedKeys.add(matchKey);
      const matched = existingMap.get(matchKey);

      if (matched) {
        const hasChange =
          matched.intake !== r.intake ||
          matched.joined !== r.joined ||
          matched.joined_y1 !== r.joined_y1 ||
          matched.joined_y2 !== r.joined_y2 ||
          matched.joined_y3 !== r.joined_y3 ||
          matched.joined_y4 !== r.joined_y4;

        branches.push({
          collegeCode: code,
          academicYear: year,
          level: r.level,
          course: r.course,
          status: hasChange ? "modified" : "unchanged",
          oldIntake: matched.intake,
          newIntake: r.intake,
          oldJoined: matched.joined ?? null,
          newJoined: r.joined ?? null,
          oldJoinedY1: matched.joined_y1,
          newJoinedY1: r.joined_y1,
          oldJoinedY2: matched.joined_y2,
          newJoinedY2: r.joined_y2,
          oldJoinedY3: matched.joined_y3,
          newJoinedY3: r.joined_y3,
          oldJoinedY4: matched.joined_y4,
          newJoinedY4: r.joined_y4,
        });
      } else {
        branches.push({
          collegeCode: code,
          academicYear: year,
          level: r.level,
          course: r.course,
          status: "added",
          oldIntake: null,
          newIntake: r.intake,
          oldJoined: null,
          newJoined: r.joined ?? null,
          newJoinedY1: r.joined_y1,
          newJoinedY2: r.joined_y2,
          newJoinedY3: r.joined_y3,
          newJoinedY4: r.joined_y4,
        });
      }
    });

    // Anything in existing but NOT in imported is kept as unchanged instead of deleted
    existing.forEach((b) => {
      const matchKey = `${b.level}::${canonicalizeCourseName(b.course)}`;
      if (!importedKeys.has(matchKey)) {
        branches.push({
          collegeCode: code,
          academicYear: year,
          level: b.level,
          course: b.course,
          status: "unchanged",
          oldIntake: b.intake,
          newIntake: b.intake,
          oldJoined: b.joined ?? null,
          newJoined: b.joined ?? null,
          oldJoinedY1: b.joined_y1,
          newJoinedY1: b.joined_y1,
          oldJoinedY2: b.joined_y2,
          newJoinedY2: b.joined_y2,
          oldJoinedY3: b.joined_y3,
          newJoinedY3: b.joined_y3,
          oldJoinedY4: b.joined_y4,
          newJoinedY4: b.joined_y4,
        });
      }
    });
  });

  // Group fee rows by college + year
  const feeImportGroups = new Map<string, ParsedFeeRow[]>();
  excelData.fees.forEach((row) => {
    if (limitToCollegeCode && row.college_code !== limitToCollegeCode) return;
    const key = `${row.college_code}::${row.academic_year}`;
    if (!feeImportGroups.has(key)) feeImportGroups.set(key, []);
    feeImportGroups.get(key)!.push(row);
  });

  // Calculate fee differences
  feeImportGroups.forEach((rows, key) => {
    const [code, year] = key.split("::");
    const dbCollege = dbColleges.get(code);
    if (!dbCollege) {
      rows.forEach((r) => {
        errorCount++;
        fees.push({
          collegeCode: code,
          academicYear: year,
          description: r.description,
          status: "error",
          error: `College code '${code}' not found in database.`,
          oldAmount: null,
          newAmount: r.fee_amount,
          oldDemand: null,
          newDemand: r.total_demand,
          oldCollection: null,
          newCollection: r.total_collection,
          oldDue: null,
          newDue: r.total_due,
          oldDateOfCredit: null,
          newDateOfCredit: r.date_of_credit,
          oldPaymentRef: null,
          newPaymentRef: r.payment_ref,
        });
      });
      return;
    }

    const existing = getExistingFees(code, year);
    const existingMap = new Map<string, FeeRow>();
    existing.forEach((f) => existingMap.set(f.description.trim().toLowerCase(), f));

    const importedKeys = new Set<string>();

    rows.forEach((r) => {
      if (r._error) {
        errorCount++;
        fees.push({
          collegeCode: code,
          academicYear: year,
          description: r.description,
          status: "error",
          error: r._error,
          oldAmount: null,
          newAmount: r.fee_amount,
          oldDemand: null,
          newDemand: r.total_demand,
          oldCollection: null,
          newCollection: r.total_collection,
          oldDue: null,
          newDue: r.total_due,
          oldDateOfCredit: null,
          newDateOfCredit: r.date_of_credit,
          oldPaymentRef: null,
          newPaymentRef: r.payment_ref,
        });
        return;
      }

      const matchKey = r.description.trim().toLowerCase();
      importedKeys.add(matchKey);
      const matched = existingMap.get(matchKey);

      if (matched) {
        const hasChange =
          matched.feeAmount !== r.fee_amount ||
          matched.totalDemand !== r.total_demand ||
          matched.totalCollection !== r.total_collection ||
          matched.totalDue !== r.total_due ||
          String(matched.dateOfCredit ?? "").trim() !== String(r.date_of_credit ?? "").trim() ||
          String(matched.paymentRef ?? "").trim() !== String(r.payment_ref ?? "").trim();

        fees.push({
          collegeCode: code,
          academicYear: year,
          description: r.description,
          status: hasChange ? "modified" : "unchanged",
          oldAmount: matched.feeAmount,
          newAmount: r.fee_amount,
          oldDemand: matched.totalDemand,
          newDemand: r.total_demand,
          oldCollection: matched.totalCollection,
          newCollection: r.total_collection,
          oldDue: matched.totalDue,
          newDue: r.total_due,
          oldDateOfCredit: matched.dateOfCredit,
          newDateOfCredit: r.date_of_credit,
          oldPaymentRef: matched.paymentRef ?? null,
          newPaymentRef: r.payment_ref,
        });
      } else {
        fees.push({
          collegeCode: code,
          academicYear: year,
          description: r.description,
          status: "added",
          oldAmount: null,
          newAmount: r.fee_amount,
          oldDemand: null,
          newDemand: r.total_demand,
          oldCollection: null,
          newCollection: r.total_collection,
          oldDue: null,
          newDue: r.total_due,
          oldDateOfCredit: null,
          newDateOfCredit: r.date_of_credit,
          oldPaymentRef: null,
          newPaymentRef: r.payment_ref,
        });
      }
    });

    // Anything in existing but not imported is deleted
    existing.forEach((f) => {
      const matchKey = f.description.trim().toLowerCase();
      if (!importedKeys.has(matchKey)) {
        fees.push({
          collegeCode: code,
          academicYear: year,
          description: f.description,
          status: "deleted",
          oldAmount: f.feeAmount,
          newAmount: null,
          oldDemand: f.totalDemand,
          newDemand: null,
          oldCollection: f.totalCollection,
          newCollection: null,
          oldDue: f.totalDue,
          newDue: null,
          oldDateOfCredit: f.dateOfCredit,
          newDateOfCredit: null,
          oldPaymentRef: f.paymentRef ?? null,
          newPaymentRef: null,
        });
      }
    });
  });

  return {
    colleges,
    branches,
    fees,
    hasErrors: errorCount > 0,
    errorCount,
  };
}

// ─── Excel Parsing Entrypoint ───────────────────────────────────────────────

export interface ParseResult {
  colleges: ParsedCollegeRow[];
  branches: ParsedBranchRow[];
  fees: ParsedFeeRow[];
  sheetsFound: { colleges: boolean; branches: boolean; fees: boolean };
  sheetNames: string[];
}

/**
 * Try to detect which sheet holds which data.
 * Priority: named match > positional fallback > header-sniffing.
 */
function detectSheet(
  wb: XLSX.WorkBook,
  patterns: RegExp[],
  positionalIndex: number
): string | null {
  // 1. Try name match
  for (const pat of patterns) {
    const found = wb.SheetNames.find((n) => pat.test(n));
    if (found) return found;
  }
  // 2. Try positional fallback (Sheet1=colleges, Sheet2=branches, Sheet3=fees)
  if (wb.SheetNames.length > positionalIndex) {
    return wb.SheetNames[positionalIndex];
  }
  return null;
}

/** Sniff the first row of a sheet to verify it contains expected column headers */
function sheetHasHeaders(wb: XLSX.WorkBook, sheetName: string, expectedKeys: string[]): boolean {
  const ws = wb.Sheets[sheetName];
  if (!ws) return false;
  const rows = XLSX.utils.sheet_to_json<any>(ws, { defval: "", header: 1 });
  if (rows.length === 0) return false;
  const headerRow = (rows[0] as any[]).map((h: any) => normalizeKey(String(h ?? "")));
  return expectedKeys.some((k) => headerRow.includes(normalizeKey(k)));
}

export async function parseExcelImportFile(file: File): Promise<ParseResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });

  let colleges: ParsedCollegeRow[] = [];
  let branches: ParsedBranchRow[] = [];
  let fees: ParsedFeeRow[] = [];

  const sheetsFound = { colleges: false, branches: false, fees: false };

  // Detect sheets by name patterns first
  let collegeSheetName = wb.SheetNames.find((n) => /college/i.test(n)) || null;
  let branchSheetName = wb.SheetNames.find((n) => /branch|course|intake/i.test(n)) || null;
  let feeSheetName = wb.SheetNames.find((n) => /fee/i.test(n)) || null;

  // If no named matches, try positional fallback with header sniffing
  const usedNames = new Set([collegeSheetName, branchSheetName, feeSheetName].filter(Boolean));

  if (!collegeSheetName) {
    // Try each unused sheet for college headers
    for (const name of wb.SheetNames) {
      if (usedNames.has(name)) continue;
      if (sheetHasHeaders(wb, name, ["collegecode", "code", "college_code", "name"])) {
        collegeSheetName = name;
        usedNames.add(name);
        break;
      }
    }
  }

  if (!branchSheetName) {
    for (const name of wb.SheetNames) {
      if (usedNames.has(name)) continue;
      if (sheetHasHeaders(wb, name, ["course", "branch", "intake", "level"])) {
        branchSheetName = name;
        usedNames.add(name);
        break;
      }
    }
  }

  if (!feeSheetName) {
    for (const name of wb.SheetNames) {
      if (usedNames.has(name)) continue;
      if (sheetHasHeaders(wb, name, ["description", "feeamount", "fee_amount", "totaldemand", "total_demand"])) {
        feeSheetName = name;
        usedNames.add(name);
        break;
      }
    }
  }

  // Parse found sheets
  if (collegeSheetName) {
    const records = XLSX.utils.sheet_to_json<any>(wb.Sheets[collegeSheetName], { defval: "" });
    if (records.length > 0) {
      colleges = parseCollegeSheet(records);
      sheetsFound.colleges = true;
    }
  }

  if (branchSheetName) {
    const records = XLSX.utils.sheet_to_json<any>(wb.Sheets[branchSheetName], { defval: "" });
    if (records.length > 0) {
      branches = parseBranchSheet(records);
      sheetsFound.branches = true;
    }
  }

  if (feeSheetName) {
    const records = XLSX.utils.sheet_to_json<any>(wb.Sheets[feeSheetName], { defval: "" });
    if (records.length > 0) {
      fees = parseFeeSheet(records);
      sheetsFound.fees = true;
    }
  }

  return { colleges, branches, fees, sheetsFound, sheetNames: wb.SheetNames };
}

// ─── Excel Template Generator ────────────────────────────────────────────────

export function generateExcelTemplate(
  colleges: College[],
  getBranchesForYear: (code: string, year: string) => Branch[],
  singleCollegeCode?: string
) {
  const wb = XLSX.utils.book_new();

  // 1. College Sheet
  const collegesToExport = singleCollegeCode
    ? colleges.filter((c) => c.code === singleCollegeCode)
    : colleges;

  const collegeRows = collegesToExport.map((c) => ({
    "College Code": c.code,
    "Name": c.name,
    "District": c.district,
    "Established Year": c.year,
    "Type (AUT/NONAUT)": c.type,
    "Category (Engineering/Pharmacy)": c.category,
    "Programme": c.programme,
    "Website": c.website,
    "NAAC Grade": c.naac,
    "Contact Email": c.email || "",
  }));
  const wsColleges = XLSX.utils.json_to_sheet(collegeRows);
  XLSX.utils.book_append_sheet(wb, wsColleges, "Colleges");

  // 2. Branches Sheet
  // Include branches across all active academic years for the exported colleges
  const branchRows: any[] = [];
  collegesToExport.forEach((c) => {
    ACADEMIC_YEARS.forEach((year) => {
      const branches = getBranchesForYear(c.code, year);
      branches.forEach((b) => {
        branchRows.push({
          "College Code": c.code,
          "Academic Year": year,
          "Level (UG/PG)": b.level,
          "Course": b.course,
          "Intake": b.intake,
          "Joined": b.joined ?? "",
          "Joined Y1": b.joined_y1 ?? "",
          "Joined Y2": b.joined_y2 ?? "",
          "Joined Y3": b.joined_y3 ?? "",
          "Joined Y4": b.joined_y4 ?? "",
        });
      });
    });
  });
  const wsBranches = XLSX.utils.json_to_sheet(branchRows);
  XLSX.utils.book_append_sheet(wb, wsBranches, "Branches");

  // 3. Fees Sheet
  const feeRows: any[] = [];
  collegesToExport.forEach((c) => {
    (c.fees ?? []).forEach((f) => {
      feeRows.push({
        "College Code": c.code,
        "Academic Year": f.academicYear || "",
        "SNo": f.sno ?? "",
        "Description": f.description,
        "Category (ALL/AUT/NONAUT)": f.category,
        "Fee Amount": f.feeAmount ?? "",
        "Total Demand": f.totalDemand ?? "",
        "Total Collection": f.totalCollection ?? "",
        "Total Due": f.totalDue ?? "",
        "Date of Credit": f.dateOfCredit || "",
        "Payment Ref": f.paymentRef || "",
      });
    });
  });
  const wsFees = XLSX.utils.json_to_sheet(feeRows);
  XLSX.utils.book_append_sheet(wb, wsFees, "Fees");

  const fileName = singleCollegeCode 
    ? `fee-portal-template-${singleCollegeCode}.xlsx`
    : `fee-portal-bulk-template.xlsx`;

  // Trigger browser download via XLSX library helper
  XLSX.writeFile(wb, fileName);
}
