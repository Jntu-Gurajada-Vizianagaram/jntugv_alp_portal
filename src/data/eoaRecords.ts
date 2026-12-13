import type { Branch } from "@/lib/collegeStore";

import sivaniPdf from "@/assets/eoa/sivani_2026-27.pdf.asset.json";
import theressaPdf from "@/assets/eoa/theressa_2026-27.pdf.asset.json";
import venkateswaraPdf from "@/assets/eoa/venkateswara_2026-27.pdf.asset.json";
import vignanPharmacyPdf from "@/assets/eoa/vignan_pharmacy_2026-27.pdf.asset.json";
import visakhaPdf from "@/assets/eoa/visakha_2026-27.pdf.asset.json";

export type EoaDocument = { year: string; source: "AICTE" | "PCI"; url: string; filename: string };

/** Static intake records parsed from official EoA / PCI letters. */
export const EOA_INTAKE: Record<string, Record<string, Branch[]>> = {
  // Sri Sivani College of Engineering
  "JNTUV-021": {
    "2025-26": [
      { level: "UG", course: "Artificial Intelligence and Machine Learning", intake: 60 },
      { level: "UG", course: "Civil Engineering", intake: 60 },
      { level: "UG", course: "Computer Science & Engineering", intake: 180 },
      { level: "UG", course: "Electrical and Electronics Engineering", intake: 60 },
      { level: "UG", course: "Electronics and Communications Engineering", intake: 60 },
      { level: "UG", course: "Mechanical Engineering", intake: 60 },
      { level: "PG", course: "MBA", intake: 60 },
      { level: "PG", course: "VLSI", intake: 12 },
      { level: "PG", course: "Computer Science & Engineering", intake: 12 },
      { level: "PG", course: "Power Electronics", intake: 12 },
    ],
    "2026-27": [
      { level: "UG", course: "Artificial Intelligence and Machine Learning", intake: 60 },
      { level: "UG", course: "Civil Engineering", intake: 60 },
      { level: "UG", course: "Computer Science & Engineering", intake: 180 },
      { level: "UG", course: "Electrical and Electronics Engineering", intake: 60 },
      { level: "UG", course: "Electronics and Communications Engineering", intake: 60 },
      { level: "UG", course: "Mechanical Engineering", intake: 60 },
      { level: "PG", course: "MBA", intake: 60 },
      { level: "PG", course: "VLSI", intake: 12 },
      { level: "PG", course: "Computer Science & Engineering", intake: 12 },
      { level: "PG", course: "Power Electronics", intake: 12 },
    ],
  },
  // Avanthi's St. Theressa Institute of Engineering & Technology, Garividi
  "JNTUV-020": {
    "2025-26": [
      { level: "UG", course: "Computer Science and Engineering", intake: 300 },
      { level: "UG", course: "CSE (AI & Machine Learning)", intake: 120 },
      { level: "UG", course: "Electrical and Electronics Engineering", intake: 60 },
      { level: "UG", course: "Electronics and Communications Engineering", intake: 120 },
      { level: "UG", course: "Mechanical Engineering", intake: 60 },
      { level: "PG", course: "Power Electronics and Electrical Drives", intake: 18 },
      { level: "PG", course: "VLSI System Design", intake: 18 },
      { level: "PG", course: "Computer Science & Engineering", intake: 18 },
      { level: "PG", course: "MBA", intake: 120 },
      { level: "PG", course: "MCA", intake: 120 },
    ],
    "2026-27": [
      { level: "UG", course: "Computer Science and Engineering", intake: 300 },
      { level: "UG", course: "CSE (AI & Machine Learning)", intake: 120 },
      { level: "UG", course: "Electrical and Electronics Engineering", intake: 60 },
      { level: "UG", course: "Electronics and Communications Engineering", intake: 120 },
      { level: "UG", course: "Mechanical Engineering", intake: 60 },
      { level: "PG", course: "Power Electronics and Electrical Drives", intake: 18 },
      { level: "PG", course: "VLSI System Design", intake: 18 },
      { level: "PG", course: "Computer Science & Engineering", intake: 18 },
      { level: "PG", course: "MBA", intake: 120 },
      { level: "PG", course: "MCA", intake: 120 },
    ],
  },
  // Sri Venkateswara College of Engineering & Technology
  "JNTUV-032": {
    "2025-26": [
      { level: "UG", course: "Artificial Intelligence and Machine Learning", intake: 60 },
      { level: "UG", course: "Civil Engineering", intake: 60 },
      { level: "UG", course: "Computer Science and Engineering", intake: 240 },
      { level: "UG", course: "CSE (AI & Machine Learning)", intake: 60 },
      { level: "UG", course: "Electrical and Electronics Engineering", intake: 30 },
      { level: "UG", course: "Electronics and Communications Engineering", intake: 120 },
      { level: "UG", course: "Mechanical Engineering", intake: 60 },
      { level: "PG", course: "Thermal Engineering", intake: 18 },
      { level: "PG", course: "Control Systems", intake: 9 },
      { level: "PG", course: "MBA", intake: 120 },
      { level: "PG", course: "Power Electronics", intake: 9 },
      { level: "PG", course: "VLSI", intake: 18 },
      { level: "PG", course: "Computer Science & Engineering", intake: 18 },
    ],
    "2026-27": [
      { level: "UG", course: "Artificial Intelligence and Machine Learning", intake: 60 },
      { level: "UG", course: "Civil Engineering", intake: 60 },
      { level: "UG", course: "Computer Science and Engineering", intake: 240 },
      { level: "UG", course: "CSE (AI & Machine Learning)", intake: 60 },
      { level: "UG", course: "Electrical and Electronics Engineering", intake: 30 },
      { level: "UG", course: "Electronics and Communications Engineering", intake: 120 },
      { level: "UG", course: "Mechanical Engineering", intake: 60 },
      { level: "PG", course: "Thermal Engineering", intake: 18 },
      { level: "PG", course: "Control Systems", intake: 9 },
      { level: "PG", course: "MBA", intake: 120 },
      { level: "PG", course: "Power Electronics", intake: 9 },
      { level: "PG", course: "VLSI", intake: 18 },
      { level: "PG", course: "Computer Science & Engineering", intake: 18 },
    ],
  },
  // Vignan Institute of Pharmaceutical Technology (PCI)
  "JNTUV-035": {
    "2026-27": [
      { level: "UG", course: "B.Pharm", intake: 100 },
      { level: "UG", course: "Pharm.D", intake: 30 },
      { level: "PG", course: "M.Pharm (Pharmacology)", intake: 15 },
      { level: "PG", course: "M.Pharm (Pharmaceutical Analysis)", intake: 15 },
      { level: "PG", course: "M.Pharm (Pharmaceutics)", intake: 15 },
    ],
  },
  // Visakha Institute of Engineering & Technology
  "JNTUV-023": {
    "2025-26": [
      { level: "UG", course: "Civil Engineering", intake: 60 },
      { level: "UG", course: "Computer Science and Engineering", intake: 240 },
      { level: "UG", course: "CSE (AI & Machine Learning)", intake: 60 },
      { level: "UG", course: "CSE (Cyber Security)", intake: 60 },
      { level: "UG", course: "CSE (Data Science)", intake: 60 },
      { level: "UG", course: "Electrical and Electronics Engineering", intake: 60 },
      { level: "UG", course: "Electronics and Communications Engineering", intake: 180 },
      { level: "UG", course: "Mechanical Engineering", intake: 150 },
      { level: "UG", course: "BBA", intake: 60 },
      { level: "UG", course: "BCA", intake: 60 },
      { level: "PG", course: "Power Systems", intake: 18 },
      { level: "PG", course: "VLSI and Embedded Systems", intake: 18 },
      { level: "PG", course: "MBA", intake: 180 },
      { level: "PG", course: "Computer Science & Engineering", intake: 18 },
      { level: "PG", course: "Thermal Engineering", intake: 18 },
      { level: "PG", course: "Structural Engineering", intake: 36 },
      { level: "PG", course: "CAD CAM", intake: 18 },
      { level: "PG", course: "MCA", intake: 180 },
    ],
    "2026-27": [
      { level: "UG", course: "Civil Engineering", intake: 60 },
      { level: "UG", course: "Computer Science and Engineering", intake: 240 },
      { level: "UG", course: "CSE (AI & Machine Learning)", intake: 60 },
      { level: "UG", course: "CSE (Cyber Security)", intake: 60 },
      { level: "UG", course: "CSE (Data Science)", intake: 60 },
      { level: "UG", course: "Electrical and Electronics Engineering", intake: 60 },
      { level: "UG", course: "Electronics and Communications Engineering", intake: 180 },
      { level: "UG", course: "Mechanical Engineering", intake: 150 },
      { level: "UG", course: "BBA", intake: 60 },
      { level: "UG", course: "BCA", intake: 60 },
      { level: "PG", course: "Power Systems", intake: 18 },
      { level: "PG", course: "VLSI and Embedded Systems", intake: 18 },
      { level: "PG", course: "MBA", intake: 180 },
      { level: "PG", course: "Computer Science & Engineering", intake: 18 },
      { level: "PG", course: "Thermal Engineering", intake: 18 },
      { level: "PG", course: "Structural Engineering", intake: 36 },
      { level: "PG", course: "CAD CAM", intake: 18 },
      { level: "PG", course: "MCA", intake: 180 },
    ],
  },
};

export const EOA_DOCUMENTS: Record<string, EoaDocument[]> = {
  "JNTUV-021": [{ year: "2026-27", source: "AICTE", url: sivaniPdf.url, filename: "Sri Sivani EoA 2026-27.pdf" }],
  "JNTUV-020": [{ year: "2026-27", source: "AICTE", url: theressaPdf.url, filename: "St. Theressa EoA 2026-27.pdf" }],
  "JNTUV-032": [{ year: "2026-27", source: "AICTE", url: venkateswaraPdf.url, filename: "Sri Venkateswara EoA 2026-27.pdf" }],
  "JNTUV-035": [{ year: "2026-27", source: "PCI", url: vignanPharmacyPdf.url, filename: "Vignan Pharmacy PCI 2026-27.pdf" }],
  "JNTUV-023": [{ year: "2026-27", source: "AICTE", url: visakhaPdf.url, filename: "Visakha EoA 2026-27.pdf" }],
};

export function getEoaIntake(code: string, year: string): Branch[] | null {
  return EOA_INTAKE[code]?.[year] ?? null;
}

export function getEoaDocuments(code: string): EoaDocument[] {
  return EOA_DOCUMENTS[code] ?? [];
}
