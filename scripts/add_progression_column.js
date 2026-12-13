import postgres from "postgres";
import dotenv from "dotenv";

dotenv.config();

const sql = postgres(process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/postgres");

async function run() {
  console.log("Adding progression_data column to branches table...");
  try {
    await sql`
      ALTER TABLE branches 
      ADD COLUMN IF NOT EXISTS progression_data JSONB DEFAULT '{}'::jsonb;
    `;
    console.log("Successfully added progression_data column.");
  } catch (err) {
    console.error("Error adding progression_data column:", err);
  } finally {
    await sql.end();
  }
}

run();
