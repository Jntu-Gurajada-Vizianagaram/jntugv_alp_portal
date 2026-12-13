import postgres from "postgres";
import "dotenv/config";

const sql = postgres(process.env.DATABASE_URL);

async function alterBranches() {
  console.log("Adding year columns to branches table...");
  try {
    await sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS joined_y1 INTEGER`;
    await sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS joined_y2 INTEGER`;
    await sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS joined_y3 INTEGER`;
    await sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS joined_y4 INTEGER`;
    console.log("Successfully added columns.");
  } catch (e) {
    console.error("Error adding columns:", e);
  } finally {
    await sql.end();
  }
}

alterBranches();
