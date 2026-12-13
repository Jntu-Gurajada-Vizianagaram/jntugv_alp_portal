import type { Branch } from "@/lib/collegeStore";
import { getEoaIntake } from "@/data/eoaRecords";
import { GitCompare, ArrowRight } from "lucide-react";

type Row = {
  course: string;
  level: "UG" | "PG";
  eoa: number | null;
  current: number | null;
};

function buildRows(eoa: Branch[] | null, current: Branch[]): Row[] {
  const map = new Map<string, Row>();
  const key = (b: Branch) => `${b.level}::${b.course.trim().toLowerCase()}`;
  (eoa ?? []).forEach((b) => {
    map.set(key(b), { course: b.course, level: b.level, eoa: Number(b.intake) || 0, current: null });
  });
  current.forEach((b) => {
    const k = key(b);
    const existing = map.get(k);
    if (existing) existing.current = Number(b.intake) || 0;
    else map.set(k, { course: b.course, level: b.level, eoa: null, current: Number(b.intake) || 0 });
  });
  return Array.from(map.values()).sort((a, b) =>
    a.level === b.level ? a.course.localeCompare(b.course) : a.level === "UG" ? -1 : 1,
  );
}

export function IntakeComparison({
  collegeCode,
  academicYear,
  currentBranches,
}: {
  collegeCode: string;
  academicYear: string;
  currentBranches: Branch[];
}) {
  const eoa = getEoaIntake(collegeCode, academicYear);
  const isEdited = currentBranches.some((b) => b.isUpdated);
  const source = isEdited ? "Database/Edited" : eoa ? "EoA/PCI" : "Seed";

  if (!eoa && currentBranches.length === 0) return null;

  const rows = buildRows(eoa, currentBranches);
  const eoaTotal = rows.reduce((s, r) => s + (r.eoa ?? 0), 0);
  const curTotal = rows.reduce((s, r) => s + (r.current ?? 0), 0);
  const diffTotal = curTotal - eoaTotal;

  return (
    <section className="rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompare className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">EoA vs Current Intake</h2>
        </div>
        <span className="rounded-md border bg-muted/40 px-2 py-1 text-[11px] uppercase tracking-wider text-muted-foreground">
          Current source: <span className="font-semibold text-foreground">{source}</span>
        </span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Side-by-side of the official EoA / PCI numbers and your edited / bulk-imported intake for{" "}
        <span className="font-semibold text-primary">{academicYear}</span>.
      </p>

      {!eoa ? (
        <div className="mt-4 rounded-md border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
          No EoA / PCI record on file for {academicYear} — nothing to compare against.
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Course</th>
                <th className="px-3 py-2 w-16">Level</th>
                <th className="px-3 py-2 w-24 text-right">EoA</th>
                <th className="px-3 py-2 w-10"></th>
                <th className="px-3 py-2 w-24 text-right">Current</th>
                <th className="px-3 py-2 w-24 text-right">Δ</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r, i) => {
                const eoaVal = r.eoa;
                const curVal = r.current;
                const diff = (curVal ?? 0) - (eoaVal ?? 0);
                const same = diff === 0 && eoaVal !== null && curVal !== null;
                return (
                  <tr key={i} className={same ? "" : "bg-amber-500/5"}>
                    <td className="px-4 py-2">{r.course}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{r.level}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {eoaVal ?? <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-3 py-2 text-center text-muted-foreground">
                      <ArrowRight className="inline h-3.5 w-3.5" />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-medium">
                      {curVal ?? <span className="text-muted-foreground">—</span>}
                    </td>
                    <td
                      className={`px-3 py-2 text-right tabular-nums font-semibold ${
                        diff === 0 ? "text-muted-foreground" : diff > 0 ? "text-emerald-600" : "text-destructive"
                      }`}
                    >
                      {diff > 0 ? `+${diff}` : diff}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-primary/5">
              <tr>
                <td className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground" colSpan={2}>
                  Total
                </td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">{eoaTotal}</td>
                <td></td>
                <td className="px-3 py-2 text-right font-bold tabular-nums text-primary">{curTotal}</td>
                <td
                  className={`px-3 py-2 text-right font-bold tabular-nums ${
                    diffTotal === 0 ? "text-muted-foreground" : diffTotal > 0 ? "text-emerald-600" : "text-destructive"
                  }`}
                >
                  {diffTotal > 0 ? `+${diffTotal}` : diffTotal}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
