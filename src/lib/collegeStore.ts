import { createServerFn } from "@tanstack/react-start";
import { sql } from "./db";
import { requireAuth, assertCanModifyCollege, getAuthenticatedUser } from "./authSession.server";

/** Fee ledger visibility: Super Admin sees all; a College Admin sees only their own college; anonymous sees none. */
export function canViewFees(user: { role: string; collegeCode?: string } | null | undefined, collegeCode: string): boolean {
  return user?.role === "SUPER_ADMIN" || (user?.role === "COLLEGE_ADMIN" && user.collegeCode === collegeCode);
}

export interface SectionMetrics {
  name: string;
  intake: number;
  joined: number;
}

export interface YearMetrics {
  prevStudents?: number;
  active: number;
  detained: number;
  dropout: number;
  lateral: number;
  transfer: number;
  other: number;
}
export interface ProgressionData {
  y1: YearMetrics;
  y2: YearMetrics;
  y3: YearMetrics;
  y4: YearMetrics;
  sections?: SectionMetrics[];
  rate?: number;
}
export type Branch = { 
  level: "UG" | "PG"; 
  course: string; 
  intake: number; 
  joined?: number; 
  joined_y1?: number; 
  joined_y2?: number; 
  joined_y3?: number; 
  joined_y4?: number; 
  sections?: SectionMetrics[];
  rate?: number;
  progression_data?: ProgressionData; 
  isUpdated?: boolean; 
  academicYear?: string 
};

export function parseProgressionData(pd: any): ProgressionData | undefined {
  if (!pd) return undefined;
  let curr = pd;

  if (typeof curr === "object" && curr !== null && !curr.y1 && curr["0"] !== undefined) {
    const keys = Object.keys(curr)
      .filter((k) => /^\d+$/.test(k))
      .sort((a, b) => Number(a) - Number(b));
    curr = keys.map((k) => (curr as any)[k]).join("");
  }

  let attempts = 15;
  while (typeof curr === "string" && attempts-- > 0) {
    try {
      curr = JSON.parse(curr);
      if (typeof curr === "object" && curr !== null && !curr.y1 && (curr as any)["0"] !== undefined) {
        const keys = Object.keys(curr)
          .filter((k) => /^\d+$/.test(k))
          .sort((a, b) => Number(a) - Number(b));
        curr = keys.map((k) => (curr as any)[k]).join("");
      }
    } catch {
      break;
    }
  }

  if (typeof curr === "object" && curr !== null && !Array.isArray(curr)) {
    const cleanObj: any = {};
    if (curr.y1) cleanObj.y1 = curr.y1;
    if (curr.y2) cleanObj.y2 = curr.y2;
    if (curr.y3) cleanObj.y3 = curr.y3;
    if (curr.y4) cleanObj.y4 = curr.y4;
    if (Array.isArray(curr.sections)) cleanObj.sections = curr.sections;
    if (curr.rate !== undefined && curr.rate !== null) cleanObj.rate = Number(curr.rate);
    return Object.keys(cleanObj).length > 0 ? (cleanObj as ProgressionData) : undefined;
  }
  return undefined;
}

/** Resolves or generates section-wise breakdown for PG courses (e.g. 120 intake -> Section A: 60, Section B: 60) */
export function getBranchSections(b: Branch): SectionMetrics[] {
  const pd = b.progression_data as any;
  if (b.sections && Array.isArray(b.sections) && b.sections.length > 0) {
    return b.sections;
  }
  if (pd && Array.isArray(pd.sections) && pd.sections.length > 0) {
    return pd.sections;
  }

  // Generate sensible section defaults for PG courses based on intake
  const intake = Number(b.intake) || 0;
  const joined = b.joined !== undefined && b.joined !== null ? Number(b.joined) : intake;

  if (intake > 60) {
    const numSections = Math.ceil(intake / 60);
    const sections: SectionMetrics[] = [];
    const letters = ["A", "B", "C", "D", "E"];
    const baseIntake = 60;
    let remainingJoined = joined;

    for (let s = 0; s < numSections; s++) {
      const isLast = s === numSections - 1;
      const sIntake = isLast ? (intake - baseIntake * s) : baseIntake;
      const sJoined = isLast ? remainingJoined : Math.min(sIntake, Math.round(joined / numSections));
      remainingJoined -= sJoined;

      sections.push({
        name: `Section ${letters[s] || s + 1}`,
        intake: sIntake,
        joined: Math.max(0, sJoined),
      });
    }
    return sections;
  }

  return [
    {
      name: "Section A (Section 1)",
      intake: intake || 60,
      joined: joined || intake || 0,
    },
  ];
}

export type FeeRow = {
  sno: number | null;
  description: string;
  category: string;
  feeAmount: number | null;
  totalDemand: number | null;
  totalCollection: number | null;
  totalDue: number | null;
  dateOfCredit: string | null;
  paymentRef?: string | null;
  academicYear?: string;
};
export type College = {
  code: string;
  name: string;
  district: string;
  year: string;
  type: "AUT" | "NONAUT";
  category: "Engineering" | "Pharmacy";
  programme: string;
  website: string;
  naac: string;
  email: string;
  principalName?: string;
  principalPhone?: string;
  alternatePhone?: string;
  address?: string;
  branches: Branch[];
  fees: FeeRow[];
};

// No server-side cache: on Vercel each serverless instance had its own copy, so a save cleared
// only the instance that handled it and the others kept serving pre-edit data for up to 10 min.
// Fees are stripped per request based on the session cookie, so the shared cache never leaks them.
export const getColleges = createServerFn({ method: "GET" }).handler(async () => {
  const sessionUser = getAuthenticatedUser();
  const user = sessionUser?.mustChangePassword ? null : sessionUser; // no fees until the default password is changed
  const all = await loadAllColleges();
  if (user?.role === "SUPER_ADMIN") return all;
  return all.map((c) => (canViewFees(user, c.code) ? c : { ...c, fees: [] }));
});

async function loadAllColleges(): Promise<College[]> {
  // Execute all 3 database queries concurrently in parallel
  const [colleges, branches, fees] = await Promise.all([
    sql`SELECT code, name, district, year, type, category, programme, website, naac, email, principal_name, principal_phone, alternate_phone, address FROM colleges`,
    sql`SELECT college_code, level, course, intake, joined, joined_y1, joined_y2, joined_y3, joined_y4, progression_data, academic_year FROM branches`,
    sql`SELECT college_code, sno, description, category, fee_amount, total_demand, total_collection, total_due, date_of_credit, payment_ref, academic_year FROM fees`
  ]);

  // Index branches and fees by college_code for lightning-fast O(1) lookup
  const branchesByCode = new Map<string, any[]>();
  for (const b of branches) {
    let list = branchesByCode.get(b.college_code);
    if (!list) {
      list = [];
      branchesByCode.set(b.college_code, list);
    }
    list.push(b);
  }

  const feesByCode = new Map<string, any[]>();
  for (const f of fees) {
    let list = feesByCode.get(f.college_code);
    if (!list) {
      list = [];
      feesByCode.set(f.college_code, list);
    }
    list.push(f);
  }

  return colleges.map((c) => ({
    code: c.code,
    name: c.name,
    district: c.district,
    year: c.year,
    type: c.type as "AUT" | "NONAUT",
    category: c.category as "Engineering" | "Pharmacy",
    programme: c.programme,
    website: c.website,
    naac: c.naac,
    email: c.email || "",
    principalName: c.principal_name || "",
    principalPhone: c.principal_phone || "",
    alternatePhone: c.alternate_phone || "",
    address: c.address || "",
    branches: (branchesByCode.get(c.code) || []).map((b) => {
      const pd = parseProgressionData(b.progression_data);
      return {
        level: b.level as "UG" | "PG",
        course: b.course,
        intake: b.intake,
        joined: b.joined !== null ? b.joined : undefined,
        joined_y1: b.joined_y1 !== null ? b.joined_y1 : undefined,
        joined_y2: b.joined_y2 !== null ? b.joined_y2 : undefined,
        joined_y3: b.joined_y3 !== null ? b.joined_y3 : undefined,
        joined_y4: b.joined_y4 !== null ? b.joined_y4 : undefined,
        sections: pd?.sections,
        rate: pd?.rate,
        progression_data: pd,
        academicYear: b.academic_year || "2025-26",
      };
    }),
    fees: (feesByCode.get(c.code) || []).map((f) => ({
      sno: f.sno,
      description: f.description,
      category: f.category,
      feeAmount: f.fee_amount ? Number(f.fee_amount) : null,
      totalDemand: f.total_demand ? Number(f.total_demand) : null,
      totalCollection: f.total_collection ? Number(f.total_collection) : null,
      totalDue: f.total_due ? Number(f.total_due) : null,
      dateOfCredit: f.date_of_credit ? (f.date_of_credit instanceof Date ? f.date_of_credit.toISOString().split("T")[0] : String(f.date_of_credit)) : null,
      paymentRef: f.payment_ref,
      academicYear: f.academic_year,
    })),
  })) as College[];
}

export const updateCollegeServer = createServerFn({ method: "POST" })
  .validator((d: { code: string; patch: Partial<College>; commitMessage?: string; userId?: string; academicYear?: string }) => d)
  .handler(async ({ data: { code, patch, commitMessage, userId, academicYear = "2025-26" } }) => {
    // Enforce authentication & verify permission for this specific college
    const user = requireAuth(["SUPER_ADMIN", "COLLEGE_ADMIN"]);
    assertCanModifyCollege(user, code);
    const effectiveUserId = user.id;

    // Fee demand/collection/due is editable by Super Admin and authorized College Admin (for their own college)
    if (user.role !== "SUPER_ADMIN" && !(user.role === "COLLEGE_ADMIN" && user.collegeCode === code)) {
      delete patch.fees;
    }

    // Only rows of `academicYear` are deleted below, so only those may be re-inserted;
    // callers send the whole college (all years) and other years would be duplicated.
    const inYear = (r: { academicYear?: string }) => (r.academicYear || academicYear) === academicYear;
    if (patch.branches) patch.branches = patch.branches.filter(inYear);
    if (patch.fees) patch.fees = patch.fees.filter(inYear);

    // 1. Fetch current database state for detailed audit log diff
    const [existingCollege] = await sql`SELECT * FROM colleges WHERE code = ${code}`;
    const existingBranches = await sql`SELECT * FROM branches WHERE college_code = ${code}`;
    const existingFees = await sql`SELECT * FROM fees WHERE college_code = ${code}`;

    const collegesDiff: any[] = [];
    const branchesDiff: any[] = [];
    const feesDiff: any[] = [];

    const fields: (keyof College)[] = ["name", "district", "year", "programme", "website", "naac", "email"];
    if (fields.some((f) => patch[f] !== undefined)) {
      const changes: any[] = [];
      for (const f of fields) {
        if (patch[f] !== undefined && existingCollege && String(patch[f] ?? "") !== String(existingCollege[f] ?? "")) {
          changes.push({
            field: String(f),
            oldValue: existingCollege[f] !== null && existingCollege[f] !== undefined ? String(existingCollege[f]) : "—",
            newValue: patch[f] !== null && patch[f] !== undefined ? String(patch[f]) : "—",
          });
        }
      }
      collegesDiff.push({
        code,
        name: patch.name || existingCollege?.name || code,
        status: "Modified",
        changes: changes.length > 0 ? changes : [{ field: "details", oldValue: "Previous info", newValue: "Updated info" }],
      });

      await sql`
        UPDATE colleges 
        SET 
          name = COALESCE(${patch.name ?? null}, name),
          district = COALESCE(${patch.district ?? null}, district),
          year = COALESCE(${patch.year ?? null}, year),
          programme = COALESCE(${patch.programme ?? null}, programme),
          website = COALESCE(${patch.website ?? null}, website),
          naac = COALESCE(${patch.naac ?? null}, naac),
          email = COALESCE(${patch.email ?? null}, email)
        WHERE code = ${code}
      `;
    }

    if (patch.branches) {
      for (const b of patch.branches) {
        const oldB = existingBranches.find((x: any) => x.level === b.level && x.course === b.course);
        branchesDiff.push({
          level: b.level,
          course: b.course,
          status: oldB ? "Updated" : "Added",
          oldIntake: oldB?.intake ?? 0,
          newIntake: b.intake,
          oldJoinedY1: oldB?.joined_y1 ?? 0,
          newJoinedY1: b.joined_y1 ?? 0,
          oldJoinedY2: oldB?.joined_y2 ?? 0,
          newJoinedY2: b.joined_y2 ?? 0,
          oldJoinedY3: oldB?.joined_y3 ?? 0,
          newJoinedY3: b.joined_y3 ?? 0,
          oldJoinedY4: oldB?.joined_y4 ?? 0,
          newJoinedY4: b.joined_y4 ?? 0,
        });
      }

      await sql`DELETE FROM branches WHERE college_code = ${code} AND (academic_year = ${academicYear} OR (academic_year IS NULL AND ${academicYear} = '2025-26'))`;
      for (const b of patch.branches) {
        const cleanPd: any = parseProgressionData(b.progression_data) || {};
        if (b.sections && (!cleanPd.sections || cleanPd.sections.length === 0)) {
          cleanPd.sections = b.sections;
        }
        if (b.rate !== undefined && cleanPd.rate === undefined) {
          cleanPd.rate = b.rate;
        }
        await sql`
          INSERT INTO branches (college_code, level, course, intake, joined, joined_y1, joined_y2, joined_y3, joined_y4, progression_data, academic_year)
          VALUES (${code}, ${b.level}, ${b.course}, ${b.intake}, ${b.joined || null}, ${b.joined_y1 || null}, ${b.joined_y2 || null}, ${b.joined_y3 || null}, ${b.joined_y4 || null}, ${sql.json(cleanPd)}, ${b.academicYear || academicYear})
        `;
      }
    }

    if (patch.fees) {
      for (const f of patch.fees) {
        const oldF = existingFees.find((x: any) => x.description === f.description || (f.sno && x.sno === f.sno));
        feesDiff.push({
          description: f.description,
          status: oldF ? "Updated" : "Added",
          oldAmount: oldF?.fee_amount ? Number(oldF.fee_amount) : 0,
          newAmount: f.feeAmount ?? 0,
          oldDemand: oldF?.total_demand ? Number(oldF.total_demand) : 0,
          newDemand: f.totalDemand ?? 0,
          oldCollection: oldF?.total_collection ? Number(oldF.total_collection) : 0,
          newCollection: f.totalCollection ?? 0,
          oldDue: oldF?.total_due ? Number(oldF.total_due) : 0,
          newDue: f.totalDue ?? 0,
        });
      }

      await sql`DELETE FROM fees WHERE college_code = ${code} AND (academic_year = ${academicYear} OR (academic_year IS NULL AND ${academicYear} = '2025-26'))`;
      for (const f of patch.fees) {
        await sql`
          INSERT INTO fees (college_code, sno, description, category, fee_amount, total_demand, total_collection, total_due, date_of_credit, payment_ref, academic_year)
          VALUES (${code}, ${f.sno}, ${f.description}, ${f.category}, ${f.feeAmount}, ${f.totalDemand}, ${f.totalCollection}, ${f.totalDue}, ${f.dateOfCredit}, ${f.paymentRef || null}, ${f.academicYear || academicYear})
        `;
      }

      // Automatically create alert in notifications table for the college
      try {
        await sql`
          INSERT INTO notifications (college_code, title, message, category, link, is_read)
          VALUES (
            ${code},
            ${`Fee Statement Updated (${academicYear})`},
            ${`Fee demand schedule and financial ledger entries have been updated for AY ${academicYear}.`},
            'FEE_DEMAND',
            ${`/college/${code}`},
            FALSE
          )
        `;
      } catch (err) {
        console.error("Failed to insert automatic fee update notification:", err);
      }
    }

    if (commitMessage && effectiveUserId && academicYear) {
      const auditPayload = {
        colleges: collegesDiff,
        branches: branchesDiff,
        fees: feesDiff,
      };
      await sql`
        INSERT INTO audit_logs (college_code, academic_year, user_id, commit_message, changes_payload)
        VALUES (${code}, ${academicYear}, ${effectiveUserId}, ${commitMessage}, ${JSON.stringify(auditPayload)})
      `;
    }

    return true;
  });

export const getAuditLogs = createServerFn({ method: "GET" }).handler(async () => {
  const user = requireAuth(["SUPER_ADMIN", "COLLEGE_ADMIN"]);

  const logs = user.role === "SUPER_ADMIN"
    ? await sql`
        SELECT l.id, l.college_code, l.academic_year, l.user_id, l.commit_message, l.changes_payload, l.created_at, 
               c.name as college_name,
               u_college.name as user_college_name
        FROM audit_logs l
        LEFT JOIN colleges c ON l.college_code = c.code
        LEFT JOIN colleges u_college ON l.user_id = u_college.code
        ORDER BY l.created_at DESC
      `
    : await sql`
        SELECT l.id, l.college_code, l.academic_year, l.user_id, l.commit_message, l.changes_payload, l.created_at, 
               c.name as college_name,
               u_college.name as user_college_name
        FROM audit_logs l
        LEFT JOIN colleges c ON l.college_code = c.code
        LEFT JOIN colleges u_college ON l.user_id = u_college.code
        WHERE l.college_code = ${user.collegeCode || ""}
        ORDER BY l.created_at DESC
      `;

  return logs.map((l) => ({
    id: l.id,
    collegeCode: l.college_code,
    collegeName: l.college_name || l.college_code,
    academicYear: l.academic_year,
    userId: l.user_id,
    userName: l.user_id === "superadmin" ? "Super Admin" : (l.user_college_name ? `${l.user_college_name} (${l.user_id})` : l.user_id),
    commitMessage: l.commit_message,
    changesPayload: l.changes_payload,
    createdAt: l.created_at ? (l.created_at instanceof Date ? l.created_at.toISOString() : String(l.created_at)) : new Date().toISOString(),
  }));
});

export const updateCollegeContactServer = createServerFn({ method: "POST" })
  .validator((d: {
    code: string;
    principalName: string;
    principalPhone: string;
    alternatePhone?: string;
    email: string;
    address?: string;
    website?: string;
  }) => d)
  .handler(async ({ data }) => {
    const user = requireAuth(["SUPER_ADMIN", "COLLEGE_ADMIN"]);
    assertCanModifyCollege(user, data.code);

    const principalNameParam = data.principalName.trim();
    const principalPhoneParam = data.principalPhone.trim();
    const alternatePhoneParam = data.alternatePhone?.trim() || null;
    const emailParam = data.email.trim();
    const addressParam = data.address?.trim() || null;
    const websiteParam = data.website?.trim() || null;

    await sql`
      UPDATE colleges
      SET 
        principal_name = ${principalNameParam},
        principal_phone = ${principalPhoneParam},
        alternate_phone = ${alternatePhoneParam},
        email = ${emailParam},
        address = ${addressParam},
        website = ${websiteParam}
      WHERE code = ${data.code}
    `;

    // Sync user email
    try {
      await sql`
        UPDATE users
        SET contact_email = ${emailParam}
        WHERE college_code = ${data.code}
      `;
    } catch {}

    // Audit log
    try {
      await sql`
        INSERT INTO audit_logs (college_code, academic_year, user_id, commit_message, changes_payload)
        VALUES (
          ${data.code},
          'SYSTEM',
          ${user.id},
          ${`Updated principal & contact directory details for College ${data.code}`},
          ${JSON.stringify({
            principal: principalNameParam,
            phone: principalPhoneParam,
            email: emailParam,
            updatedBy: user.id
          })}
        )
      `;
    } catch {}

    return { success: true };
  });
