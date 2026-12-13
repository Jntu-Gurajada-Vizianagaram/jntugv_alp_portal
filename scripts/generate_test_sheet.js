import postgres from "postgres";
import pkg from "xlsx";
import "dotenv/config";
import path from "path";

const { utils, writeFile } = pkg;
const sql = postgres(process.env.DATABASE_URL);

async function run() {
  const collegeCode = "JNTUV-021"; // Sri Sivani College of Engineering
  console.log(`Fetching data for ${collegeCode}...`);

  // 1. Fetch college info
  const [college] = await sql`
    SELECT code, name, district, year, type, category, programme, website, naac, email 
    FROM colleges 
    WHERE code = ${collegeCode}
  `;

  if (!college) {
    console.error(`College ${collegeCode} not found in database!`);
    await sql.end();
    process.exit(1);
  }

  // 2. Fetch branches
  const branches = await sql`
    SELECT college_code, level, course, intake, joined, joined_y1, joined_y2, joined_y3, joined_y4
    FROM branches
    WHERE college_code = ${collegeCode}
  `;

  // 3. Fetch fees
  const fees = await sql`
    SELECT college_code, sno, description, category, fee_amount, total_demand, total_collection, total_due, date_of_credit, payment_ref, academic_year
    FROM fees
    WHERE college_code = ${collegeCode}
  `;

  console.log(`Retrieved ${branches.length} branches and ${fees.length} fees rows.`);

  // 4. Generate Excel
  const wb = utils.book_new();

  // Sheet 1: Colleges
  const collegeRows = [{
    "College Code": college.code,
    "Name": college.name,
    "District": college.district,
    "Established Year": college.year,
    "Type (AUT/NONAUT)": college.type,
    "Category (Engineering/Pharmacy)": college.category,
    "Programme": college.programme,
    "Website": college.website,
    "NAAC Grade": college.naac,
    "Contact Email": college.email || "",
  }];
  const wsColleges = utils.json_to_sheet(collegeRows);
  utils.book_append_sheet(wb, wsColleges, "Colleges");

  // Sheet 2: Branches (Mock multiple academic years and add student data)
  const branchRows = [];
  const years = ["2025-26", "2026-27"];
  
  years.forEach((year) => {
    branches.forEach((b) => {
      // Create some mock variation based on intake for testing
      const mockBase = b.intake || 60;
      
      branchRows.push({
        "College Code": b.college_code,
        "Academic Year": year,
        "Level (UG/PG)": b.level,
        "Course": b.course,
        "Intake": b.intake,
        "Joined": mockBase,
        "Joined Y1": mockBase - 2,
        "Joined Y2": mockBase - 5,
        "Joined Y3": mockBase - 8,
        "Joined Y4": mockBase - 10,
      });
    });
  });
  const wsBranches = utils.json_to_sheet(branchRows);
  utils.book_append_sheet(wb, wsBranches, "Branches");

  // Sheet 3: Fees
  const feeRows = fees.map((f) => ({
    "College Code": f.college_code,
    "Academic Year": f.academic_year || "2025-26",
    "SNo": f.sno ?? "",
    "Description": f.description,
    "Category (ALL/AUT/NONAUT)": f.category,
    "Fee Amount": f.fee_amount ? Number(f.fee_amount) : "",
    "Total Demand": f.total_demand ? Number(f.total_demand) : "",
    "Total Collection": f.total_collection ? Number(f.total_collection) : "",
    "Total Due": f.total_due ? Number(f.total_due) : "",
    "Date of Credit": f.date_of_credit || "",
    "Payment Ref": f.payment_ref || "",
  }));
  const wsFees = utils.json_to_sheet(feeRows);
  utils.book_append_sheet(wb, wsFees, "Fees");

  const outputPath = path.resolve("test-import-JNTUV-021-v2.xlsx");
  writeFile(wb, outputPath);
  console.log(`Excel sheet successfully written to: ${outputPath}`);

  await sql.end();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
