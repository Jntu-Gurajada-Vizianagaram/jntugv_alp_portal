import postgres from "postgres";
import dotenv from "dotenv";

dotenv.config();

const sql = postgres(process.env.DATABASE_URL, { ssl: "require" });

async function run() {
  console.log("Creating notifications table in Neon PostgreSQL...");
  await sql`
    CREATE TABLE IF NOT EXISTS notifications (
      id SERIAL PRIMARY KEY,
      college_code TEXT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT DEFAULT 'FEE_DEMAND',
      link TEXT,
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_notifications_college 
    ON notifications(college_code, created_at DESC);
  `;

  console.log("notifications table and index created successfully.");

  // Check existing notifications count
  const [{ count }] = await sql`SELECT count(*) FROM notifications`;
  if (Number(count) === 0) {
    console.log("Seeding initial fee demand broadcast notifications...");
    await sql`
      INSERT INTO notifications (college_code, title, message, category, link)
      VALUES 
        (NULL, 'Official Circular: Academic Year 2025-26 UCS Fee Ledger Published', 'Directorate of Academic Audit has published the official UCS and Affiliation fee demands for AY 2025-26.', 'CIRCULAR', '/'),
        ('JNTUV-003', 'Fee Demand Notice: Pending Dues for AY 2025-26', 'Your institution has an outstanding fee demand under University Common Services. Please verify and clear at earliest.', 'FEE_DEMAND', '/college/JNTUV-003'),
        ('JNTUV-005', 'Fee Reconciliation Notice: AY 2025-26', 'Accounts section has generated the certified fee statement. Download official PDF from college ledger.', 'FEE_DEMAND', '/college/JNTUV-005')
    `;
    console.log("Initial sample notifications seeded.");
  } else {
    console.log(`Found ${count} existing notifications in table.`);
  }

  await sql.end();
}

run().catch((e) => {
  console.error("Migration error:", e);
  process.exit(1);
});
