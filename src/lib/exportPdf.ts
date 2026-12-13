import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getBranchSections, type College } from "./collegeStore";
import logo from "@/assets/jntugv-logo.png.asset.json";
import { filterFeesByYear } from "./academicYearFilter";
import { getBranchesForYear } from "./cohortProgression";

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch(logo.url);
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function buildCollegePdf(c: College, academicYear: string): Promise<jsPDF> {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const M = 40;


  const logoData = await loadLogoDataUrl();
  if (logoData) {
    try { doc.addImage(logoData, "PNG", M, 30, 50, 50); } catch {}
  }

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(30, 58, 138);
  doc.text("JNTU Gurajada Vizianagaram", M + 60, 48);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(80);
  doc.text("Academic Ledger Portal (ALP) — Institutional Fee Summary", M + 60, 64);
  doc.setFontSize(9);
  doc.text(`Academic Year: ${academicYear}`, M + 60, 78);

  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(1);
  doc.line(M, 92, W - M, 92);

  // College info
  let y = 110;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(20);
  doc.text(c.name, M, y);
  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90);
  const leftCol = [
    `Code: ${c.code}`,
    `Type: ${c.type === "AUT" ? "Autonomous" : "Non-Autonomous"}`,
    `Category: ${c.category}`,
    `Established: ${c.year}`,
  ];
  const rightCol = [
    `District: ${c.district}`,
    `NAAC: ${c.naac || "—"}`,
    `Programme: ${c.programme}`,
  ];

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90);

  let leftY = y;
  leftCol.forEach((line) => {
    doc.text(line, M, leftY);
    leftY += 13;
  });

  let rightY = y;
  rightCol.forEach((line) => {
    doc.text(line, W / 2 + 10, rightY);
    rightY += 13;
  });

  y = Math.max(leftY, rightY) + 2;

  if (c.website) {
    doc.setTextColor(30, 58, 138);
    doc.textWithLink(`Website: ${c.website}`, M, y, { url: c.website });
    y += 14;
  }

  // Only fees for the selected academic year (and applicable to this college's type)
  const applicableAll = (c.fees ?? []).filter((f) => f.category === "ALL" || f.category === c.type);
  const applicable = filterFeesByYear(applicableAll, academicYear);
  const exclude = /application|inspection|affiliation/i;
  const rateFor = (lvl: "UG" | "PG") => {
    const re = lvl === "UG"
      ? /(UG|B\.?Tech|B\.?Pharm|per course)/i
      : /(PG|M\.?Tech|M\.?Pharm|per course)/i;
    const row = applicable.find((f) => re.test(f.description) && !exclude.test(f.description));
    if (row && Number(row.feeAmount) > 0) return Number(row.feeAmount);
    return lvl === "PG" ? 30000 : 0;
  };
  const ugRate = rateFor("UG");
  const pgRate = rateFor("PG");

  // Year-context strip
  y += 6;
  doc.setFillColor(219, 234, 254);
  doc.rect(M, y, W - 2 * M, 18, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(30, 58, 138);
  doc.text(`Fees & rates for Academic Year ${academicYear}`, M + 8, y + 12);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(80);
  doc.text(
    `${applicable.length} of ${applicableAll.length} fee record${applicableAll.length === 1 ? "" : "s"} fall in this year`,
    W - M - 8, y + 12, { align: "right" }
  );
  y += 18;


  // Branches & totals
  const activeBranches = getBranchesForYear(c, academicYear).branches;
  for (const lvl of ["UG", "PG"] as const) {
    const items = activeBranches.filter((b) => b.level === lvl);
    if (items.length === 0) continue;
    const isPg = lvl === "PG";
    const defaultRate = isPg ? pgRate : ugRate;
    const getJoined = (b: any) => {
      if (b.joined !== undefined && b.joined !== null) return Number(b.joined);
      const yrTotal = (b.joined_y1 || 0) + (b.joined_y2 || 0) + (b.joined_y3 || 0) + (b.joined_y4 || 0);
      return yrTotal;
    };
    const subIntake = items.reduce((s, b) => s + (b.intake || 0), 0);
    const subJoined = items.reduce((s, b) => s + getJoined(b), 0);
    const subSections = isPg ? items.reduce((s, b) => s + getBranchSections(b).length, 0) : 0;
    const subTotal = items.reduce((s, b) => {
      const bRate = b.rate ?? defaultRate;
      if (isPg) {
        const secs = getBranchSections(b).length;
        return s + secs * bRate;
      }
      return s + getJoined(b) * bRate;
    }, 0);

    y += 14;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 58, 138);
    doc.text(`${lvl === "UG" ? "Undergraduate" : "Postgraduate"} Programmes`, M, y);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(90);
    doc.text(
      isPg
        ? `Rate: ₹${defaultRate.toLocaleString("en-IN")} / section (section-wise)`
        : `Rate: ₹${defaultRate.toLocaleString("en-IN")} / student`,
      W - M, y, { align: "right" }
    );

    autoTable(doc, {
      startY: y + 6,
      margin: { left: M, right: M },
      head: isPg
        ? [["Course", "Total Intake", "Joined", "Sections", "Rate (₹/sec)", "Total (₹)"]]
        : [["Course", "Total Intake", "Joined", "Rate (₹)", "Total (₹)"]],
      body: items.map((b) => {
        const j = getJoined(b);
        const bRate = b.rate ?? defaultRate;
        if (isPg) {
          const secs = getBranchSections(b).length;
          const tot = secs * bRate;
          return [
            b.course,
            String(b.intake),
            String(j),
            String(secs),
            bRate ? bRate.toLocaleString("en-IN") : "—",
            tot ? tot.toLocaleString("en-IN") : "—",
          ];
        }
        return [
          b.course,
          String(b.intake),
          String(j),
          bRate ? bRate.toLocaleString("en-IN") : "—",
          bRate ? (j * bRate).toLocaleString("en-IN") : "—",
        ];
      }),
      foot: [
        isPg
          ? [
              `${lvl} Total`,
              String(subIntake),
              String(subJoined),
              String(subSections),
              "Section-wise",
              subTotal ? `₹${subTotal.toLocaleString("en-IN")}` : "—",
            ]
          : [
              `${lvl} Total`,
              String(subIntake),
              String(subJoined),
              "",
              subTotal ? `₹${subTotal.toLocaleString("en-IN")}` : "—",
            ],
      ],
      styles: { fontSize: 9, cellPadding: 5 },
      headStyles: { fillColor: [30, 58, 138], textColor: 255 },
      footStyles: { fillColor: [219, 234, 254], textColor: 20, fontStyle: "bold" },
      columnStyles: isPg
        ? { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } }
        : { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY;
  }

  // Fees on record (already filtered by academic year)
  y += 18;
  if (y > 700) { doc.addPage(); y = 60; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(30, 58, 138);
  doc.text(`Fees on Record — ${academicYear}`, M, y);

  const isApplication = (d: string) => d.toLowerCase().includes("application");
  const isInspection = (d: string) => d.toLowerCase().includes("inspection");
  const filteredApplicable = c.type === "NONAUT"
    ? applicable.filter((f) => isApplication(f.description) || isInspection(f.description))
    : applicable;

  if (filteredApplicable.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(
      `No fee records dated within academic year ${academicYear} for this college.`,
      M, y + 18
    );
  } else {
    const totalDemand = filteredApplicable.reduce((s, f) => s + (Number(f.totalDemand) || 0), 0);
    const totalColl = filteredApplicable.reduce((s, f) => s + (Number(f.totalCollection) || 0), 0);
    const totalDue = filteredApplicable.reduce((s, f) => s + (Number(f.totalDue) || 0), 0);

    autoTable(doc, {
      startY: y + 6,
      margin: { left: M, right: M },
      head: [["Description", "Fee", "Demand", "Collection", "Due", "Date", "DD No./RTGS/SBI Collect"]],
      body: filteredApplicable.map((f) => [
        f.description,
        `₹${(f.feeAmount ?? 0).toLocaleString("en-IN")}`,
        `₹${(f.totalDemand ?? 0).toLocaleString("en-IN")}`,
        `₹${(f.totalCollection ?? 0).toLocaleString("en-IN")}`,
        `₹${(f.totalDue ?? 0).toLocaleString("en-IN")}`,
        f.dateOfCredit || "—",
        f.paymentRef || "—",
      ]),
      foot: [[
        `Year Total (${filteredApplicable.length} record${filteredApplicable.length === 1 ? "" : "s"})`,
        "",
        `₹${totalDemand.toLocaleString("en-IN")}`,
        `₹${totalColl.toLocaleString("en-IN")}`,
        `₹${totalDue.toLocaleString("en-IN")}`,
        "",
        "",
      ]],
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [30, 58, 138], textColor: 255 },
      footStyles: { fillColor: [219, 234, 254], textColor: 20, fontStyle: "bold" },
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 4) {
          const due = filteredApplicable[data.row.index]?.totalDue ?? 0;
          if (due > 0) data.cell.styles.textColor = [180, 30, 30];
        }
      },
    });
  }


  // Footer
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      `Generated ${new Date().toLocaleString("en-IN")}  •  Academic Ledger Portal (ALP) — JNTU GV  •  Page ${i} of ${pages}`,
      W / 2,
      doc.internal.pageSize.getHeight() - 20,
      { align: "center" }
    );
  }

  return doc;
}

export async function exportCollegePdf(c: College, academicYear: string) {
  const doc = await buildCollegePdf(c, academicYear);
  doc.save(`${c.code}-${c.name.replace(/[^a-z0-9]+/gi, "_")}-${academicYear}.pdf`);
}

export async function previewCollegePdfUrl(c: College, academicYear: string): Promise<string> {
  const doc = await buildCollegePdf(c, academicYear);
  const blob = doc.output("blob");
  return URL.createObjectURL(blob);
}

