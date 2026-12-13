import { getBranchSections, type College } from "./collegeStore";
import { getBranchesForYear } from "./cohortProgression";

function escape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows.map((r) => r.map(escape).join(",")).join("\n");
}

export function download(filename: string, content: string, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportCollegesCsv(list: College[], filename: string) {
  const header = [
    "Code", "Name", "Category", "Type", "District", "Established", "NAAC",
    "Programme", "Website", "Total Intake", "UG Intake", "PG Intake",
    "Application Fee", "Inspection Fee", "Course Fee (per course)",
  ];
  const rows: (string | number | null | undefined)[][] = [header];
  for (const c of list) {
    const branches = c.branches;
    const ug = branches.filter((b) => b.level === "UG").reduce((s, b) => s + (b.intake || 0), 0);
    const pg = branches.filter((b) => b.level === "PG").reduce((s, b) => s + (b.intake || 0), 0);
    const applicable = (c.fees ?? []).filter((f) => f.category === "ALL" || f.category === c.type);
    const pick = (kw: RegExp) => applicable.find((f) => kw.test(f.description))?.feeAmount ?? "";
    rows.push([
      c.code, c.name, c.category, c.type === "AUT" ? "Autonomous" : "Non-Autonomous",
      c.district, c.year, c.naac, c.programme, c.website, ug + pg, ug, pg,
      pick(/application/i), pick(/inspection/i),
      applicable.find((f) => /per course|M\.Tech|M\.Pharm/i.test(f.description))?.feeAmount ?? "",
    ]);
  }
  download(filename, toCsv(rows));
}

export function exportCollegeDetailCsv(c: College, academicYear?: string) {
  const lines: string[] = [];
  lines.push(toCsv([["College", c.name]]));
  lines.push(toCsv([
    ["Code", c.code], ["Category", c.category],
    ["Type", c.type === "AUT" ? "Autonomous" : "Non-Autonomous"],
    ["District", c.district], ["Established", c.year], ["NAAC", c.naac],
    ["Programme", c.programme], ["Website", c.website],
    ...(academicYear ? [["Academic Year", academicYear]] : []),
  ]));
  lines.push("");
  lines.push("Branches");
  const applicable = (c.fees ?? []).filter((f) => f.category === "ALL" || f.category === c.type);
  const exclude = /application|inspection|affiliation/i;
  const ugRate = applicable.find((f) => /(UG|B\.?Tech|B\.?Pharm|per course)/i.test(f.description) && !exclude.test(f.description))?.feeAmount ?? 0;
  const pgRate = applicable.find((f) => /(PG|M\.?Tech|M\.?Pharm|per course)/i.test(f.description) && !exclude.test(f.description))?.feeAmount ?? 30000;
  lines.push(toCsv([["Level", "Course", "Total Intake", "Joined", "Sections", "Rate", "Basis", "Total"]]));
  const branches = academicYear ? getBranchesForYear(c, academicYear).branches : c.branches;
  const branchRows = branches.map((b) => {
    const isPg = b.level === "PG";
    const rate = isPg ? (b.rate ?? (pgRate || 30000)) : (b.rate ?? ugRate);
    const j = b.joined !== undefined && b.joined !== null ? Number(b.joined) : ((b.joined_y1 || 0) + (b.joined_y2 || 0) + (b.joined_y3 || 0) + (b.joined_y4 || 0));
    const secCount = isPg ? getBranchSections(b).length : 1;
    const total = isPg ? (secCount * rate) : (j * rate);
    const basis = isPg ? `${secCount} section${secCount > 1 ? "s" : ""}` : `${j} students`;
    return [b.level, b.course, b.intake, j, isPg ? secCount : "", rate || "", basis, total];
  });
  lines.push(toCsv(branchRows));
  lines.push("");
  lines.push("Fees on Record");
  lines.push(toCsv([["S.No", "Description", "Category", "Fee", "Demand", "Collection", "Due", "Date", "DD No./RTGS/SBI Collect"]]));

  const isApplication = (d: string) => d.toLowerCase().includes("application");
  const isInspection = (d: string) => d.toLowerCase().includes("inspection");
  const filteredFees = c.type === "NONAUT"
    ? (c.fees ?? []).filter((f) => isApplication(f.description) || isInspection(f.description))
    : (c.fees ?? []);

  const feeRows = filteredFees.map((f) => [
    f.sno ?? "", f.description, f.category, f.feeAmount ?? "",
    f.totalDemand ?? "", f.totalCollection ?? "", f.totalDue ?? "", f.dateOfCredit ?? "",
    f.paymentRef ?? "",
  ]);
  lines.push(toCsv(feeRows));
  download(`${c.code}-${c.name.replace(/[^a-z0-9]+/gi, "_")}${academicYear ? `-${academicYear}` : ""}.csv`, lines.join("\n"));
}

