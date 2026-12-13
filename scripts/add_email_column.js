import postgres from "postgres";
import "dotenv/config";

const sql = postgres(process.env.DATABASE_URL);

async function migrate() {
  console.log("Adding email column to colleges table...");
  await sql`
    ALTER TABLE colleges 
    ADD COLUMN IF NOT EXISTS email TEXT DEFAULT NULL
  `;
  console.log("Done.");
  await sql.end();
}

migrate().catch(err => {
  console.error("Migration failed", err);
  process.exit(1);
});
