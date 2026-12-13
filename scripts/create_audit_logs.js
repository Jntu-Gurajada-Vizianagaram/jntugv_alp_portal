import postgres from "postgres";
import dotenv from "dotenv";

dotenv.config();

const sql = postgres(process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/postgres");

async function run() {
  console.log("Creating audit_logs table...");
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        college_code TEXT NOT NULL,
        academic_year TEXT NOT NULL,
        user_id TEXT NOT NULL,
        commit_message TEXT NOT NULL,
        changes_payload JSONB NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `;
    console.log("Successfully created audit_logs table.");
  } catch (err) {
    console.error("Error creating audit_logs table:", err);
  } finally {
    await sql.end();
  }
}

run();
