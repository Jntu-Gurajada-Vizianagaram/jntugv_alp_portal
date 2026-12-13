// Self-check: AITAM (JNTUV-010) filled only 2026-27; earlier years must derive from it.
import postgres from "postgres";
import assert from "node:assert";
import { getBranchesForYear, getYearTotal } from "../src/lib/cohortProgression";
import { parseProgressionData } from "../src/lib/collegeStore";

const sql = postgres(process.env.DATABASE_URL!, { ssl: "require", max: 1 });
const rows = await sql`SELECT * FROM branches WHERE college_code='JNTUV-010'`;
await sql.end();
const college: any = { code: "JNTUV-010", branches: rows.map((b) => ({ level: b.level, course: b.course, intake: b.intake,
  joined: b.joined ?? undefined, joined_y1: b.joined_y1 ?? undefined, joined_y2: b.joined_y2 ?? undefined,
  joined_y3: b.joined_y3 ?? undefined, joined_y4: b.joined_y4 ?? undefined,
  progression_data: parseProgressionData(b.progression_data), academicYear: b.academic_year || "2025-26" })) };
for (const y of ["2026-27", "2025-26", "2024-25", "2021-22"]) {
  const r = getBranchesForYear(college, y);
  const cse = r.branches.find((b) => b.level === "UG" && b.course === "Computer Science And Engineering" && b.intake === 360)!;
  console.log(y, "derived:", r.isDerived, "from", r.refYear, "CSE y1-y4:", (["y1","y2","y3","y4"] as const).map((k) => getYearTotal(cse, k)).join("/"));
}
const y25 = getBranchesForYear(college, "2025-26");
assert(y25.isDerived && y25.refYear === "2026-27");
const civ = y25.branches.find((b) => b.course === "Civil Engineering" && b.intake === 120)!;
assert.equal(getYearTotal(civ, "y1"), 91, "2025-26 Y1 = 2026-27 Y2 promoted, laterals excluded");
console.log("OK");
