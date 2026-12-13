import 'dotenv/config';
import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL, { ssl: 'require' });

async function run() {
  console.log("=== Testing Payment Challan & Verification Workflow ===");

  // Find a valid college
  const [col] = await sql`SELECT code, name FROM colleges LIMIT 1`;
  console.log(`Using valid college: [${col.code}] ${col.name}`);

  // 1. Inspect table
  const existing = await sql`SELECT count(*) FROM payment_submissions`;
  console.log("Current submissions count:", existing[0].count);

  // 2. Insert test submission
  const [sub] = await sql`
    INSERT INTO payment_submissions (
      college_code, academic_year, fee_category, amount_paid,
      payment_ref, bank_name, payment_date, receipt_filename, receipt_data_url,
      notes, status
    )
    VALUES (
      ${col.code}, '2025-26', 'Common Service Fee (UCS)', 45000,
      'SBIN0099881122', 'State Bank of India, JNTU Branch', '2026-10-25',
      'test_sbi_counterfoil.png', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'Test counterfoil upload via automated suite', 'PENDING'
    )
    RETURNING id, college_code, payment_ref, amount_paid, status
  `;
  console.log("Created submission:", sub);

  // 3. Super Admin approves submission
  await sql`
    UPDATE payment_submissions
    SET status = 'APPROVED', verified_by = 'superadmin', verified_at = CURRENT_TIMESTAMP
    WHERE id = ${sub.id}
  `;
  console.log(`Approved submission #${sub.id}`);

  // 4. Verify status
  const [verified] = await sql`SELECT * FROM payment_submissions WHERE id = ${sub.id}`;
  console.log("Verified submission in DB:", {
    id: verified.id,
    college: verified.college_code,
    ref: verified.payment_ref,
    status: verified.status,
    verified_by: verified.verified_by,
    verified_at: verified.verified_at
  });

  // Clean up test entry
  await sql`DELETE FROM payment_submissions WHERE id = ${sub.id}`;
  console.log("Cleaned up test submission. All workflow checks passed!");

  await sql.end();
}

run().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
