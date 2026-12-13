import type { Branch, College, ProgressionData, YearMetrics } from "./collegeStore";
import { getBranchOverride } from "./branchOverrides";
import { getEoaIntake } from "@/data/eoaRecords";

export const DATA_YEAR = "2025-26";

/** Extracts the start year number from an academic year string like "2025-26" or "2025". */
export function getStartYear(yearStr: string): number {
  const m = /^(\d{4})/.exec(yearStr);
  return m ? parseInt(m[1], 10) : 2025;
}

/** Calculates total active students in a given year for a branch. */
export function getYearTotal(b: Branch, yKey: "y1" | "y2" | "y3" | "y4"): number {
  const pd = b.progression_data;
  if (pd && pd[yKey]) {
    const m = pd[yKey];
    return (m.active || 0) + (m.lateral || 0);
  }
  const legacy = (b as any)[`joined_${yKey}`];
  if (legacy !== undefined && legacy !== null) return Number(legacy);
  if (yKey === "y1" && b.joined !== undefined && b.joined !== null) return Number(b.joined);
  return 0;
}

/** Retrieves YearMetrics for a branch year level, providing default zero values if missing. */
export function getYearMetrics(b: Branch, yKey: "y1" | "y2" | "y3" | "y4"): YearMetrics {
  const pd = b.progression_data;
  if (pd && pd[yKey]) {
    return pd[yKey];
  }
  const tot = getYearTotal(b, yKey);
  return { active: tot, detained: 0, dropout: 0, lateral: 0, transfer: 0, other: 0 };
}

/**
 * Derives cohort progression for `targetYear` based on `sourceBranches` from `sourceYear`.
 *
 * Cohort Progression Logic:
 * delta = targetStartYear - sourceStartYear
 * For target year level T (1 for y1, 2 for y2, 3 for y3, 4 for y4):
 * Source year level S = T - delta
 *
 * Examples:
 * 1) Source = 2025-26, Target = 2024-25 (delta = -1):
 *    - 2024-25 Y1 (T=1) <- S = 1 - (-1) = 2 (2025-26 Y2)
 *    - 2024-25 Y2 (T=2) <- S = 2 - (-1) = 3 (2025-26 Y3)
 *    - 2024-25 Y3 (T=3) <- S = 3 - (-1) = 4 (2025-26 Y4)
 *    - 2024-25 Y4 (T=4) <- S = 5 (graduated/out of range -> 0)
 *
 * 2) Source = 2025-26, Target = 2026-27 (delta = +1):
 *    - 2026-27 Y1 (T=1) <- S = 0 (new intake -> 0)
 *    - 2026-27 Y2 (T=2) <- S = 1 (2025-26 Y1)
 *    - 2026-27 Y3 (T=3) <- S = 2 (2025-26 Y2)
 *    - 2026-27 Y4 (T=4) <- S = 3 (2025-26 Y3)
 */
export function deriveCohortProgression(
  sourceBranches: Branch[],
  sourceYear: string,
  targetYear: string
): Branch[] {
  if (sourceYear === targetYear) return sourceBranches;

  const sourceStart = getStartYear(sourceYear);
  const targetStart = getStartYear(targetYear);
  const delta = targetStart - sourceStart;

  const yearKeys: ("y1" | "y2" | "y3" | "y4")[] = ["y1", "y2", "y3", "y4"];

  return sourceBranches.map((b) => {
    const maxYears = b.level === "UG" ? 4 : 2;
    const newPd: ProgressionData = {
      y1: { prevStudents: 0, active: 0, detained: 0, dropout: 0, lateral: 0, transfer: 0, other: 0 },
      y2: { prevStudents: 0, active: 0, detained: 0, dropout: 0, lateral: 0, transfer: 0, other: 0 },
      y3: { prevStudents: 0, active: 0, detained: 0, dropout: 0, lateral: 0, transfer: 0, other: 0 },
      y4: { prevStudents: 0, active: 0, detained: 0, dropout: 0, lateral: 0, transfer: 0, other: 0 },
    };

    const newJoinedY: Record<string, number> = {};

    for (let T = 1; T <= maxYears; T++) {
      const targetKey = yearKeys[T - 1];
      const S = T - delta;

      if (S >= 1 && S <= maxYears) {
        const sourceKey = yearKeys[S - 1];
        const srcMetrics = getYearMetrics(b, sourceKey);
        const srcTotal = getYearTotal(b, sourceKey);

        if (delta > 0) {
          // Moving forward in time (e.g. 2025-26 -> 2026-27)
          newPd[targetKey] = {
            prevStudents: T > 1 ? srcTotal : 0,
            active: srcTotal,
            detained: 0,
            dropout: 0,
            lateral: 0,
            transfer: 0,
            other: 0,
          };
        } else {
          // Moving backward in time (e.g. 2025-26 -> 2024-25). Laterals joined in the source year,
          // so they weren't in this cohort a year earlier — use promoted/joined (`active`) only.
          const cohortCount = srcMetrics.prevStudents && srcMetrics.prevStudents > 0 ? srcMetrics.prevStudents : srcMetrics.active;
          newPd[targetKey] = {
            prevStudents: T > 1 ? cohortCount : 0,
            active: cohortCount,
            detained: 0,
            dropout: 0,
            lateral: 0,
            transfer: 0,
            other: 0,
          };
        }
        newJoinedY[`joined_${targetKey}`] = newPd[targetKey].active;
      } else {
        // Out of range (new intake needed for Y1 going forward, or older graduated batch going backward)
        newPd[targetKey] = {
          prevStudents: 0,
          active: 0,
          detained: 0,
          dropout: 0,
          lateral: 0,
          transfer: 0,
          other: 0,
        };
        newJoinedY[`joined_${targetKey}`] = 0;
      }
    }

    return {
      ...b,
      joined_y1: newJoinedY.joined_y1 ?? 0,
      joined_y2: newJoinedY.joined_y2 ?? 0,
      joined_y3: newJoinedY.joined_y3 ?? 0,
      joined_y4: newJoinedY.joined_y4 ?? 0,
      progression_data: newPd,
      isUpdated: false,
    };
  });
}

/**
 * Gets branches for a college and academic year, checking overrides and EoA records,
 * falling back to auto-derived cohort progression from reference records if unedited.
 */
export function getBranchesForYear(
  college: College,
  academicYear: string
): { branches: Branch[]; isDerived: boolean; refYear: string } {
  const inYear = (y: string) => (college.branches || []).filter((b) => (b.academicYear || DATA_YEAR) === y);
  const hasStudents = (bs: Branch[]) =>
    bs.some((b) => (["y1", "y2", "y3", "y4"] as const).some((k) => getYearTotal(b, k) > 0));

  // 1. Direct DB branches for target academic year (with entered student numbers)
  const dbBranches = inYear(academicYear);
  if (hasStudents(dbBranches)) {
    return { branches: dbBranches, isDerived: false, refYear: academicYear };
  }

  // 2. Local override fallback
  const override = getBranchOverride(college.code, academicYear);
  if (override && override.length > 0) {
    return { branches: override, isDerived: false, refYear: academicYear };
  }

  // 3. Official EoA fallback
  const eoa = getEoaIntake(college.code, academicYear);
  if (eoa && eoa.length > 0) {
    return { branches: eoa, isDerived: false, refYear: academicYear };
  }

  // 4. Derive from the nearest year the college actually filled (e.g. 2026-27 → 2025-26),
  //    preferring the later year on a tie. Intake-only seed rows don't count as filled.
  const target = getStartYear(academicYear);
  const filledYears = [...new Set((college.branches || []).map((b) => b.academicYear || DATA_YEAR))]
    .filter((y) => y !== academicYear && hasStudents(inYear(y)))
    .sort((a, b) => Math.abs(getStartYear(a) - target) - Math.abs(getStartYear(b) - target) || getStartYear(b) - getStartYear(a));
  if (filledYears.length > 0) {
    const refYear = filledYears[0];
    return { branches: deriveCohortProgression(inYear(refYear), refYear, academicYear), isDerived: true, refYear };
  }

  // 5. Nothing filled anywhere: show this year's intake-only rows, else derive from base year rows/override
  if (dbBranches.length > 0) {
    return { branches: dbBranches, isDerived: false, refYear: academicYear };
  }
  const baseBranches = inYear(DATA_YEAR);
  const refBranches = baseBranches.length > 0 ? baseBranches : (getBranchOverride(college.code, DATA_YEAR) || []);
  if (refBranches.length > 0) {
    return { branches: deriveCohortProgression(refBranches, DATA_YEAR, academicYear), isDerived: true, refYear: DATA_YEAR };
  }

  return { branches: [], isDerived: false, refYear: academicYear };
}
