import postgres from "postgres";
import fs from "fs";
import path from "path";
import "dotenv/config";

const sql = postgres(process.env.DATABASE_URL);

async function migrate() {
  console.log("Creating tables...");
  await sql`
    CREATE TABLE IF NOT EXISTS colleges (
      code TEXT PRIMARY KEY,
      name TEXT,
      district TEXT,
      year TEXT,
      type TEXT,
      category TEXT,
      programme TEXT,
      website TEXT,
      naac TEXT
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS branches (
      id SERIAL PRIMARY KEY,
      college_code TEXT REFERENCES colleges(code) ON DELETE CASCADE,
      level TEXT,
      course TEXT,
      intake INTEGER,
      joined INTEGER,
      joined_y1 INTEGER,
      joined_y2 INTEGER,
      joined_y3 INTEGER,
      joined_y4 INTEGER
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS fees (
      id SERIAL PRIMARY KEY,
      college_code TEXT REFERENCES colleges(code) ON DELETE CASCADE,
      sno INTEGER,
      description TEXT,
      category TEXT,
      fee_amount NUMERIC,
      total_demand NUMERIC,
      total_collection NUMERIC,
      total_due NUMERIC,
      date_of_credit TEXT,
      payment_ref TEXT,
      academic_year TEXT
    )
  `;

  console.log("Reading data...");
  const dataPath = path.resolve("src/data/colleges.json");
  const data = JSON.parse(fs.readFileSync(dataPath, "utf-8"));

  console.log(`Found ${data.length} colleges to insert.`);

  for (const college of data) {
    try {
      await sql`
        INSERT INTO colleges (code, name, district, year, type, category, programme, website, naac)
        VALUES (${college.code}, ${college.name}, ${college.district}, ${college.year}, ${college.type}, ${college.category}, ${college.programme}, ${college.website}, ${college.naac})
        ON CONFLICT (code) DO NOTHING
      `;

      // delete existing branches/fees to allow re-running
      await sql`DELETE FROM branches WHERE college_code = ${college.code}`;
      await sql`DELETE FROM fees WHERE college_code = ${college.code}`;

      for (const branch of college.branches || []) {
        await sql`
          INSERT INTO branches (college_code, level, course, intake, joined, joined_y1, joined_y2, joined_y3, joined_y4)
          VALUES (${college.code}, ${branch.level}, ${branch.course}, ${branch.intake}, ${branch.joined || null}, ${branch.joined_y1 || null}, ${branch.joined_y2 || null}, ${branch.joined_y3 || null}, ${branch.joined_y4 || null})
        `;
      }

      for (const fee of college.fees || []) {
        await sql`
          INSERT INTO fees (college_code, sno, description, category, fee_amount, total_demand, total_collection, total_due, date_of_credit, payment_ref, academic_year)
          VALUES (${college.code}, ${fee.sno}, ${fee.description}, ${fee.category}, ${fee.feeAmount}, ${fee.totalDemand}, ${fee.totalCollection}, ${fee.totalDue}, ${fee.dateOfCredit}, ${fee.paymentRef || null}, ${fee.academicYear || null})
        `;
      }
      process.stdout.write(".");
    } catch (err) {
      console.error(`\nError inserting college ${college.code}:`, err.message);
    }
  }

  console.log("\nMigration completed successfully.");
  await sql.end();
}

migrate().catch(err => {
  console.error("Migration failed", err);
  process.exit(1);
});
