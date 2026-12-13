import pkg from "xlsx";
import path from "path";

const { utils, writeFile } = pkg;

function createMockExcel() {
  console.log("Generating updated mock Excel template with exact DB course names...");

  const wb = utils.book_new();

  // 1. Colleges Sheet
  const collegeRows = [
    {
      "College Code": "JNTUV-002",
      "Name": "MVGR College of Engineering (A)",
      "District": "Vizianagaram",
      "Established Year": "1997",
      "Type (AUT/NONAUT)": "AUT",
      "Category (Engineering/Pharmacy)": "Engineering",
      "Programme": "B.Tech, M.Tech, MCA",
      "Website": "https://www.mvgrce.edu.in",
      "NAAC Grade": "A+",
      "Contact Email": "principal@mvgrce.edu.in",
    },
  ];
  const wsColleges = utils.json_to_sheet(collegeRows);
  utils.book_append_sheet(wb, wsColleges, "Colleges");

  // 2. Branches Sheet (Using exact course names from the database for matching)
  const branchRows = [
    {
      "College Code": "JNTUV-002",
      "Academic Year": "2025-26",
      "Level (UG/PG)": "UG",
      "Course": "Computer Science & Engineering - (CSE)",
      "Intake": 360,
      "Joined": 355,
      "Joined Y1": 355,
      "Joined Y2": 328,
      "Joined Y3": 315,
      "Joined Y4": 300,
    },
    {
      "College Code": "JNTUV-002",
      "Academic Year": "2025-26",
      "Level (UG/PG)": "UG",
      "Course": "Electronics & Communication Engineering - (ECE)",
      "Intake": 198,
      "Joined": 195,
      "Joined Y1": 195,
      "Joined Y2": 190,
      "Joined Y3": 185,
      "Joined Y4": 180,
    },
    {
      "College Code": "JNTUV-002",
      "Academic Year": "2025-26",
      "Level (UG/PG)": "UG",
      "Course": "Mechanical Engineering - (MEC)",
      "Intake": 132,
      "Joined": 128,
      "Joined Y1": 128,
      "Joined Y2": 125,
      "Joined Y3": 120,
      "Joined Y4": 115,
    },
  ];
  const wsBranches = utils.json_to_sheet(branchRows);
  utils.book_append_sheet(wb, wsBranches, "Branches");

  // 3. Fees Sheet
  const feeRows = [
    {
      "College Code": "JNTUV-002",
      "Academic Year": "2025-26",
      "SNo": 1,
      "Description": "Tuition Fee UG (B.Tech)",
      "Category (ALL/AUT/NONAUT)": "AUT",
      "Fee Amount": 72000,
      "Total Demand": 45000000,
      "Total Collection": 43000000,
      "Total Due": 2000000,
      "Date of Credit": "2025-10-15",
      "Payment Ref": "TXN2025001",
    },
  ];
  const wsFees = utils.json_to_sheet(feeRows);
  utils.book_append_sheet(wb, wsFees, "Fees");

  const outputPath = path.resolve("mock_test_import_data.xlsx");
  writeFile(wb, outputPath);
  console.log(`Mock Excel sheet written successfully to: ${outputPath}`);
}

createMockExcel();
