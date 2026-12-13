import "dotenv/config";
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL);

async function run() {
  await sql`DELETE FROM fees WHERE college_code = 'JNTUV-021' AND academic_year IN ('2025-26', '2026-27')`;
  await sql`DELETE FROM audit_logs WHERE college_code = 'JNTUV-021'`;
  
  // Reset branch student metrics that we modified to null to clean up test data
  await sql`UPDATE branches SET joined_y1 = null, joined_y2 = null, joined_y3 = null, joined_y4 = null, progression_data = null WHERE college_code = 'JNTUV-021'`;
  
  console.log("Deleted test data for JNTUV-021.");
  
  await sql.end();
}

run().catch(console.error);
