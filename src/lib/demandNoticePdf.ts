import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { College, FeeRow } from "./collegeStore";
import logo from "@/assets/jntugv-logo.png.asset.json";
import { filterFeesByYear } from "./academicYearFilter";
import { zipSync } from "fflate";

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

// Convert number to Indian currency words
export function numberToWordsIndian(num: number): string {
  if (!num || isNaN(num) || num <= 0) return "Zero Rupees Only";

  const a = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
  ];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function inWords(n: number): string {
    let str = "";
    if (n > 19) {
      str += b[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + a[n % 10] : "");
    } else {
      str += a[n];
    }
    return str;
  }

  const crores = Math.floor(num / 10000000);
  num %= 10000000;
  const lakhs = Math.floor(num / 100000);
  num %= 100000;
  const thousands = Math.floor(num / 1000);
  num %= 1000;
  const hundreds = Math.floor(num / 100);
  const remaining = Math.floor(num % 100);

  const parts: string[] = [];
  if (crores > 0) parts.push(`${inWords(crores)} Crore`);
  if (lakhs > 0) parts.push(`${inWords(lakhs)} Lakh`);
  if (thousands > 0) parts.push(`${inWords(thousands)} Thousand`);
  if (hundreds > 0) parts.push(`${inWords(hundreds)} Hundred`);
  if (remaining > 0) parts.push(inWords(remaining));

  return `Rupees ${parts.join(" ")} Only`;
}

export async function buildDemandNoticePdf(
  college: College,
  academicYear: string,
  dueDateStr?: string
): Promise<jsPDF> {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const M = 40;
  const effectiveDueDate = dueDateStr || "15-11-2026";
  const issueDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  // 1. Logo
  const logoData = await loadLogoDataUrl();
  if (logoData) {
    try {
      doc.addImage(logoData, "PNG", M, 30, 48, 48);
    } catch {}
  }

  // 2. University Official Letterhead
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(23, 37, 84); // Navy blue
  doc.text("JAWAHARLAL NEHRU TECHNOLOGICAL UNIVERSITY GURAJADA", W / 2 + 15, 42, { align: "center" });
  doc.text("VIZIANAGARAM", W / 2 + 15, 56, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(30, 58, 138);
  doc.text("DIRECTORATE OF ACADEMIC AUDIT & UNIVERSITY FINANCE", W / 2 + 15, 70, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text("Vizianagaram - 535003, Andhra Pradesh, India · Web: www.jntugv.edu.in · Email: daa@jntugv.edu.in", W / 2 + 15, 82, { align: "center" });

  // University Header Border
  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(1.5);
  doc.line(M, 92, W - M, 92);
  doc.setLineWidth(0.5);
  doc.line(M, 94.5, W - M, 94.5);

  let y = 112;

  // 3. Dispatch Reference & Issue Dates
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`Lr. No: JNTUGV/DAA/FEE-DEMAND/${academicYear}/${college.code}`, M, y);

  doc.setFont("helvetica", "normal");
  doc.text(`Date of Issue: ${issueDate}`, W - M, y, { align: "right" });
  y += 18;

  // 4. Addressee
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text("To", M, y);
  y += 12;
  doc.setFont("helvetica", "normal");
  doc.text("The Principal,", M, y);
  y += 12;
  doc.setFont("helvetica", "bold");
  doc.text(`${college.name} (Code: ${college.code})`, M, y);
  y += 12;
  doc.setFont("helvetica", "normal");
  if (college.address) {
    const lines = doc.splitTextToSize(college.address, 320);
    doc.text(lines, M, y);
    y += lines.length * 11;
  } else {
    doc.text(`${college.district} District, Andhra Pradesh.`, M, y);
    y += 12;
  }

  y += 4;

  // 5. Subject & Reference
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(23, 37, 84);
  const subText = `Sub: JNTUGV - DAA - Institutional Fee Demand Statement for Academic Year ${academicYear} - Remittance of University Common Services (UCS) and Affiliation Fees - Demand Notice Issued - Reg.`;
  const subLines = doc.splitTextToSize(subText, W - M * 2);
  doc.text(subLines, M, y);
  y += subLines.length * 12 + 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Ref: 1. Andhra Pradesh State Higher Education Regulatory and Monitoring Commission statutes.", M, y);
  y += 11;
  doc.text("     2. University Executive Council Resolution on Affiliation and Common Service fee schedules.", M, y);
  y += 16;

  // 6. University Order Body
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  const bodyPara = `Sir/Madam,\nWith reference to the subject cited above, the Directorate of Academic Audit hereby notifies the fee demand for your institution for the Academic Year ${academicYear}. In accordance with university statutory provisions, all affiliated and autonomous colleges are required to remit their stipulated University Common Service (UCS) Fees and Affiliation dues on or before the due date specified below.`;
  const bodyLines = doc.splitTextToSize(bodyPara, W - M * 2);
  doc.text(bodyLines, M, y);
  y += bodyLines.length * 11 + 8;

  // 7. Applicable Fees Calculation
  const applicableAll = (college.fees ?? []).filter((f) => f.category === "ALL" || f.category === college.type);
  const applicableFees = filterFeesByYear(applicableAll, academicYear);

  let totalDemand = 0;
  let totalCollection = 0;
  let totalDue = 0;

  const tableRows = applicableFees.map((f, idx) => {
    const d = Number(f.totalDemand) || 0;
    const c = Number(f.totalCollection) || 0;
    const due = Math.max(0, d - c);
    totalDemand += d;
    totalCollection += c;
    totalDue += due;

    return [
      idx + 1,
      f.description,
      f.category === "ALL" ? "General" : f.category === "AUT" ? "Autonomous" : "Affiliated",
      `₹${d.toLocaleString("en-IN")}`,
      `₹${c.toLocaleString("en-IN")}`,
      `₹${due.toLocaleString("en-IN")}`,
    ];
  });

  // If table is empty, show default UCS & Affiliation line items
  if (tableRows.length === 0) {
    tableRows.push([
      1,
      "University Common Service Fee (UCS)",
      college.type,
      "₹0",
      "₹0",
      "₹0",
    ]);
  }

  // AutoTable
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [["S.No", "Fee Head / Description", "Category", "Total Demand", "Amount Paid", "Balance Due"]],
    body: [
      ...tableRows,
      [
        "",
        { content: "TOTAL STATUTORY PAYABLE DUES", colSpan: 2, styles: { fontStyle: "bold", halign: "right" } },
        { content: `₹${totalDemand.toLocaleString("en-IN")}`, styles: { fontStyle: "bold", halign: "right" } },
        { content: `₹${totalCollection.toLocaleString("en-IN")}`, styles: { fontStyle: "bold", halign: "right" } },
        { content: `₹${totalDue.toLocaleString("en-IN")}`, styles: { fontStyle: "bold", halign: "right", textColor: [185, 28, 28] } },
      ],
    ],
    theme: "grid",
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: 255,
      fontSize: 8,
      fontStyle: "bold",
      halign: "center",
    },
    bodyStyles: {
      fontSize: 8,
      textColor: 30,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 35 },
      1: { halign: "left" },
      2: { halign: "center", cellWidth: 70 },
      3: { halign: "right", cellWidth: 75 },
      4: { halign: "right", cellWidth: 75 },
      5: { halign: "right", cellWidth: 75 },
    },
  });

  y = (doc as any).lastAutoTable.finalY + 14;

  // 8. Amount in Words Box
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(M, y, W - M * 2, 28, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text("Net Payable in Words: ", M + 10, y + 17);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 58, 138);
  doc.text(numberToWordsIndian(totalDue), M + 115, y + 17);
  y += 38;

  // 9. Remittance Instructions & University Bank Details
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(23, 37, 84);
  doc.text("MODE OF PAYMENT & UNIVERSITY BANK DETAILS:", M, y);
  y += 12;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);

  const bankBoxY = y;
  doc.roundedRect(M, bankBoxY, W - M * 2, 48, 3, 3, "S");

  doc.text("• Bank Name: State Bank of India (SBI)", M + 10, bankBoxY + 14);
  doc.text("• Branch: JNTU-GV Campus Branch, Vizianagaram", M + 10, bankBoxY + 26);
  doc.text("• Account Name: The Registrar, JNTU Gurajada Vizianagaram", M + 10, bankBoxY + 38);

  doc.text("• Account Number: 41029384756", W / 2 + 10, bankBoxY + 14);
  doc.text("• IFSC Code: SBIN0021487", W / 2 + 10, bankBoxY + 26);
  doc.text(`• Final Remittance Due Date: ${effectiveDueDate}`, W / 2 + 10, bankBoxY + 38);

  y = bankBoxY + 58;

  // 10. Important Mandatory Notice
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(100);
  doc.text(
    "Note: After payment via SBI Collect, RTGS, or Bank Counterfoil, the college MUST upload the counterfoil receipt & UTR reference",
    M,
    y
  );
  y += 10;
  doc.text(
    "into the Academic Ledger Portal (ALP) for formal university reconciliation and clearance certificate issuance.",
    M,
    y
  );
  y += 35;

  // 11. Signatures
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);

  doc.text("DIRECTOR OF ACADEMIC AUDIT", M + 20, y);
  doc.text("FINANCE OFFICER / REGISTRAR", W - M - 180, y);
  y += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("JNTU Gurajada Vizianagaram", M + 20, y);
  doc.text("JNTU Gurajada Vizianagaram", W - M - 180, y);

  y += 20;

  // 12. Copy to
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(100);
  doc.text("Copy submitted to:", M, y);
  y += 10;
  doc.setFont("helvetica", "normal");
  doc.text("1. The Hon'ble Vice-Chancellor's Peshi, JNTUGV.", M, y);
  y += 9;
  doc.text("2. The Rector, JNTUGV.", M, y);
  y += 9;
  doc.text("3. Directorate Office File / Master Ledger Section.", M, y);

  // 13. Footer
  const H = doc.internal.pageSize.getHeight();
  doc.setFontSize(7);
  doc.setTextColor(140);
  doc.text(
    `Official Computer-Generated Fee Demand Statement — JNTUGV Academic Ledger Portal (ALP) · Generated on ${issueDate}`,
    W / 2,
    H - 20,
    { align: "center" }
  );

  return doc;
}

export async function downloadDemandNoticePdf(
  college: College,
  academicYear: string,
  dueDateStr?: string
) {
  const doc = await buildDemandNoticePdf(college, academicYear, dueDateStr);
  doc.save(`JNTUGV_Fee_Demand_Notice_${college.code}_${academicYear}.pdf`);
}

export async function getDemandNoticePdfBlob(
  college: College,
  academicYear: string,
  dueDateStr?: string
): Promise<Uint8Array> {
  const doc = await buildDemandNoticePdf(college, academicYear, dueDateStr);
  const ab = doc.output("arraybuffer");
  return new Uint8Array(ab);
}

export async function previewDemandNoticeUrl(
  college: College,
  academicYear: string,
  dueDateStr?: string
): Promise<string> {
  const doc = await buildDemandNoticePdf(college, academicYear, dueDateStr);
  const blob = doc.output("blob");
  return URL.createObjectURL(blob);
}

export async function generateBatchDemandZip(
  colleges: College[],
  academicYear: string,
  dueDateStr: string,
  onProgress?: (current: number, total: number) => void
): Promise<Blob> {
  const files: Record<string, Uint8Array> = {};

  for (let i = 0; i < colleges.length; i++) {
    const c = colleges[i];
    if (onProgress) onProgress(i + 1, colleges.length);
    const pdfBytes = await getDemandNoticePdfBlob(c, academicYear, dueDateStr);
    const filename = `Fee_Demand_${c.code}_${c.name.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 30)}_${academicYear}.pdf`;
    files[filename] = pdfBytes;
  }

  const zipped = zipSync(files);
  return new Blob([zipped as any], { type: "application/zip" });
}
