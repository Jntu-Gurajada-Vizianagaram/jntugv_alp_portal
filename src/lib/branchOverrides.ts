import type { Branch } from "./collegeStore";

const KEY = "jntugv-branch-overrides-v1";

type Store = Record<string, Record<string, Branch[]>>; // code -> year -> branches

function readAll(): Store {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    return {};
  }
}

function writeAll(s: Store) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function getBranchOverride(code: string, year: string): Branch[] | null {
  const s = readAll();
  return s[code]?.[year] ?? null;
}

export function setBranchOverride(code: string, year: string, branches: Branch[]) {
  const s = readAll();
  s[code] = { ...(s[code] ?? {}), [year]: branches };
  writeAll(s);
}

export function clearBranchOverride(code: string, year: string) {
  const s = readAll();
  if (s[code]) {
    delete s[code][year];
    writeAll(s);
  }
}

/** Sanitize / validate a branch. Returns [cleanBranch, errorMessage|null]. */
export function validateBranch(b: Branch): { branch: Branch; error: string | null } {
  const course = (b.course ?? "").toString().trim().slice(0, 200);
  // Keep unknown levels (e.g. seeded "Diploma") as-is; coercing them to UG created empty duplicate UG rows on save.
  const level = (b.level || "UG") as Branch["level"];
  const raw = Number(b.intake);
  let error: string | null = null;
  let intake = 0;
  if (!Number.isFinite(raw)) {
    error = "Intake must be a number";
  } else if (raw < 0) {
    error = "Intake cannot be negative";
  } else if (raw > 100000) {
    error = "Intake is unrealistically large";
  } else {
    intake = Math.floor(raw);
  }
  if (!course) error = error ?? "Course name required";
  return { branch: { ...b, level, course, intake }, error };
}

export function validateBranches(list: Branch[]): { branches: Branch[]; errors: Record<number, string> } {
  const errors: Record<number, string> = {};
  const branches = list.map((b, i) => {
    const { branch, error } = validateBranch(b);
    if (error) errors[i] = error;
    return branch;
  });
  return { branches, errors };
}
