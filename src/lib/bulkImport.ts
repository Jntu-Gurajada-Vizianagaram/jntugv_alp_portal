import { createServerFn } from "@tanstack/react-start";
import { sql } from "./db";
import { parseProgressionData, type Branch, type FeeRow, type College } from "./collegeStore";
import { requireAuth } from "./authSession.server";

export interface BulkImportPayload {
  userId: string;
  commitMessage: string;
  collegesToUpdate: {
    code: string;
    patch: Partial<Omit<College, "branches" | "fees">>;
  }[];
  branchesToUpdate: {
    collegeCode: string;
    academicYear?: string;
    branches: Branch[];
  }[];
  feesToUpdate: {
    collegeCode: string;
    academicYear: string;
    fees: FeeRow[];
  }[];
  // List of all college codes affected, for audit logs
  affectedColleges: string[];
}

export const bulkImportServer = createServerFn({ method: "POST" })
  .validator((d: BulkImportPayload) => d)
  .handler(async ({ data: { userId, commitMessage, collegesToUpdate, branchesToUpdate, feesToUpdate, affectedColleges } }) => {
    // Only Super Admin can perform bulk imports across institutions
    const user = requireAuth(["SUPER_ADMIN"]);
    const effectiveUserId = user.id;

    // Execute everything in a database transaction for reliability
    try {
      await sql.begin(async (tx) => {
        
        // 1. Update college info
        for (const item of collegesToUpdate) {
          const p = item.patch;
          await tx`
            UPDATE colleges 
            SET 
              name = COALESCE(${p.name ?? null}, name),
              district = COALESCE(${p.district ?? null}, district),
              year = COALESCE(${p.year ?? null}, year),
              type = COALESCE(${p.type ?? null}, type),
              category = COALESCE(${p.category ?? null}, category),
              programme = COALESCE(${p.programme ?? null}, programme),
              website = COALESCE(${p.website ?? null}, website),
              naac = COALESCE(${p.naac ?? null}, naac),
              email = COALESCE(${p.email ?? null}, email)
            WHERE code = ${item.code}
          `;
        }

        // 2. Update branches
        for (const item of branchesToUpdate) {
          const targetYr = item.academicYear || "2025-26";
          const existingDbBranches = await tx`SELECT * FROM branches WHERE college_code = ${item.collegeCode} AND (academic_year = ${targetYr} OR (academic_year IS NULL AND ${targetYr} = '2025-26'))`;
          
          const existingMap = new Map();
          existingDbBranches.forEach((b) => {
            const key = `${b.level}::${b.course.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "").trim()}`;
            existingMap.set(key, b);
          });

          const mergedList = [...existingDbBranches];
          for (const b of item.branches) {
            const fuzzyKey = `${b.level}::${b.course.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "").trim()}`;
            const matched = existingMap.get(fuzzyKey);
            if (matched) {
              const matchIdx = mergedList.findIndex(m => m.id === matched.id);
              if (matchIdx >= 0) {
                mergedList[matchIdx] = {
                  ...mergedList[matchIdx],
                  intake: b.intake,
                  joined: b.joined !== undefined && b.joined !== null ? b.joined : mergedList[matchIdx].joined,
                  joined_y1: b.joined_y1 !== undefined && b.joined_y1 !== null ? b.joined_y1 : mergedList[matchIdx].joined_y1,
                  joined_y2: b.joined_y2 !== undefined && b.joined_y2 !== null ? b.joined_y2 : mergedList[matchIdx].joined_y2,
                  joined_y3: b.joined_y3 !== undefined && b.joined_y3 !== null ? b.joined_y3 : mergedList[matchIdx].joined_y3,
                  joined_y4: b.joined_y4 !== undefined && b.joined_y4 !== null ? b.joined_y4 : mergedList[matchIdx].joined_y4,
                  progression_data: b.progression_data || mergedList[matchIdx].progression_data,
                  academic_year: b.academicYear || targetYr,
                };
              }
            } else {
              mergedList.push({
                college_code: item.collegeCode,
                level: b.level,
                course: b.course,
                intake: b.intake,
                joined: b.joined || null,
                joined_y1: b.joined_y1 || null,
                joined_y2: b.joined_y2 || null,
                joined_y3: b.joined_y3 || null,
                joined_y4: b.joined_y4 || null,
                progression_data: b.progression_data || {},
                academic_year: b.academicYear || targetYr,
              });
            }
          }

          await tx`DELETE FROM branches WHERE college_code = ${item.collegeCode} AND (academic_year = ${targetYr} OR (academic_year IS NULL AND ${targetYr} = '2025-26'))`;
          for (const b of mergedList) {
            const cleanPd = parseProgressionData(b.progression_data) || {};
            await tx`
              INSERT INTO branches (college_code, level, course, intake, joined, joined_y1, joined_y2, joined_y3, joined_y4, progression_data, academic_year)
              VALUES (
                ${item.collegeCode}, 
                ${b.level}, 
                ${b.course}, 
                ${b.intake}, 
                ${b.joined || null}, 
                ${b.joined_y1 || null}, 
                ${b.joined_y2 || null}, 
                ${b.joined_y3 || null}, 
                ${b.joined_y4 || null}, 
                ${tx.json(cleanPd)},
                ${b.academic_year || targetYr}
              )
            `;
          }
        }

        // 3. Update fees (academic years are specified per row, so delete and insert per year)
        // Group the incoming fees to identify which college+year pairs to wipe
        const wipeKeys = new Set<string>(); // "collegeCode::academicYear"
        feesToUpdate.forEach((item) => {
          wipeKeys.add(`${item.collegeCode}::${item.academicYear}`);
        });

        // Wipe fees for college+year combinations that are in the import
        for (const key of wipeKeys) {
          const [cCode, aYear] = key.split("::");
          await tx`DELETE FROM fees WHERE college_code = ${cCode} AND academic_year = ${aYear}`;
        }

        // Insert new fee records
        for (const item of feesToUpdate) {
          for (const f of item.fees) {
            await tx`
              INSERT INTO fees (college_code, sno, description, category, fee_amount, total_demand, total_collection, total_due, date_of_credit, payment_ref, academic_year)
              VALUES (
                ${item.collegeCode}, 
                ${f.sno}, 
                ${f.description}, 
                ${f.category}, 
                ${f.feeAmount}, 
                ${f.totalDemand}, 
                ${f.totalCollection}, 
                ${f.totalDue}, 
                ${f.dateOfCredit}, 
                ${f.paymentRef || null}, 
                ${item.academicYear}
              )
            `;
          }
        }

        // 4. Create Audit Logs
        for (const code of affectedColleges) {
          const collegePatch = collegesToUpdate.find((x) => x.code === code)?.patch || {};
          const branchItems = branchesToUpdate.find((x) => x.collegeCode === code)?.branches || [];
          const feeItems = feesToUpdate.find((x) => x.collegeCode === code)?.fees || [];

          const collegesDiff: any[] = [];
          if (Object.keys(collegePatch).length > 0) {
            const changes = Object.entries(collegePatch).map(([field, val]) => ({
              field,
              oldValue: "—",
              newValue: String(val ?? "—"),
            }));
            collegesDiff.push({
              code,
              name: String(collegePatch.name || code),
              status: "Modified",
              changes,
            });
          }

          const branchesDiff = branchItems.map((b) => ({
            level: b.level,
            course: b.course,
            status: "Updated",
            oldIntake: 0,
            newIntake: b.intake,
            oldJoinedY1: 0,
            newJoinedY1: b.joined_y1 ?? b.joined ?? 0,
            oldJoinedY2: 0,
            newJoinedY2: b.joined_y2 ?? 0,
            oldJoinedY3: 0,
            newJoinedY3: b.joined_y3 ?? 0,
            oldJoinedY4: 0,
            newJoinedY4: b.joined_y4 ?? 0,
          }));

          const feesDiff = feeItems.map((f) => ({
            description: f.description,
            status: "Updated",
            oldAmount: 0,
            newAmount: f.feeAmount ?? 0,
            oldDemand: 0,
            newDemand: f.totalDemand ?? 0,
            oldCollection: 0,
            newCollection: f.totalCollection ?? 0,
            oldDue: 0,
            newDue: f.totalDue ?? 0,
          }));

          const payloadSummary = {
            colleges: collegesDiff,
            branches: branchesDiff,
            fees: feesDiff,
          };

          // Determine main academic year to tag in the log
          let mainYear = "2025-26";
          const feeItem = feesToUpdate.find((x) => x.collegeCode === code);
          if (feeItem) {
            mainYear = feeItem.academicYear;
          }

          await tx`
            INSERT INTO audit_logs (college_code, academic_year, user_id, commit_message, changes_payload)
            VALUES (${code}, ${mainYear}, ${effectiveUserId}, ${commitMessage}, ${JSON.stringify(payloadSummary)})
          `;
        }
      });
      return true;
    } catch (error: any) {
      console.error("Database transaction failed during bulk import:", error);
      throw new Error(`Failed to commit bulk import: ${error?.message || "Unknown database error"}`);
    }
  });
