import postgres from "postgres";
import dotenv from "dotenv";

dotenv.config();

const sql = postgres(process.env.DATABASE_URL, { ssl: "require" });

async function run() {
  console.log("Creating payment_submissions table in Neon PostgreSQL...");
  await sql`
    CREATE TABLE IF NOT EXISTS payment_submissions (
      id SERIAL PRIMARY KEY,
      college_code TEXT NOT NULL REFERENCES colleges(code) ON DELETE CASCADE,
      academic_year TEXT NOT NULL,
      fee_category TEXT NOT NULL DEFAULT 'UCS',
      fee_sno INTEGER,
      amount_paid NUMERIC NOT NULL,
      payment_ref TEXT NOT NULL,
      bank_name TEXT NOT NULL,
      payment_date DATE NOT NULL,
      receipt_filename TEXT,
      receipt_data_url TEXT,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING',
      rejection_reason TEXT,
      verified_by TEXT,
      verified_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_payment_submissions_college
    ON payment_submissions(college_code, academic_year, status);
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_payment_submissions_status
    ON payment_submissions(status, created_at DESC);
  `;

  console.log("payment_submissions table and indexes created successfully.");
  await sql.end();
}

run().catch((e) => {
  console.error("Migration error:", e);
  process.exit(1);
});
