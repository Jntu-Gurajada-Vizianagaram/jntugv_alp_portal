import type { FeeRow } from "./collegeStore";

/** Academic year "YYYY-YY" → [startDate, endDate] (Jul 1 → Jun 30). */
export function academicYearRange(year: string): [Date, Date] | null {
  const m = /^(\d{4})-(\d{2})$/.exec(year);
  if (!m) return null;
  const start = parseInt(m[1], 10);
  return [new Date(start, 6, 1), new Date(start + 1, 5, 30, 23, 59, 59)];
}

/** Parse "DD.MM.YYYY" or "DD/MM/YYYY" or "YYYY-MM-DD". */
export function parseFeeDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const dot = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s);
  if (dot) return new Date(+dot[3], +dot[2] - 1, +dot[1]);
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]);
  const t = Date.parse(s);
  return isNaN(t) ? null : new Date(t);
}

export function filterFeesByYear(fees: FeeRow[], academicYear: string): FeeRow[] {
  const range = academicYearRange(academicYear);
  if (!range) return fees;
  const [start, end] = range;
  return fees.filter((f) => {
    if (f.academicYear) return f.academicYear === academicYear;
    const d = parseFeeDate(f.dateOfCredit);
    if (!d) return false;
    return d >= start && d <= end;
  });
}
