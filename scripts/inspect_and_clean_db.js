import postgres from "postgres";
import "dotenv/config";

const DATABASE_URL = process.env.DATABASE_URL;

const sql = postgres(DATABASE_URL, { ssl: "require" });

async function cleanLogs() {
  console.log("=== Inspecting and cleaning superadmin logs ===");
  const recentLogs = await sql`
    SELECT id, college_code, commit_message, user_id, created_at 
    FROM audit_logs 
    ORDER BY created_at DESC 
    LIMIT 10
  `;
  console.log("Recent logs in DB:", recentLogs);

  // Delete recent superadmin logs
  const deleted = await sql`
    DELETE FROM audit_logs 
    WHERE user_id = 'superadmin' 
    RETURNING id, commit_message
  `;
  console.log("Deleted superadmin logs:", deleted);

  await sql.end();
}

cleanLogs().catch(console.error);
