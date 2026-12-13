// Adds forced-password-change + login lockout columns, and flags every account
// still on its default password (superadmin: admin123, colleges: <code>123).
// Safe to re-run.
import postgres from "postgres";
import bcrypt from "bcryptjs";
import "dotenv/config";

const sql = postgres(process.env.DATABASE_URL, { ssl: "require" });

async function migrate() {
  await sql`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS failed_attempts INT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ
  `;
  const users = await sql`SELECT id, username, role, password_hash FROM users`;
  let flagged = 0;
  for (const u of users) {
    const defaultPass = u.role === "SUPER_ADMIN" ? "admin123" : `${u.username}123`;
    if (await bcrypt.compare(defaultPass, u.password_hash)) {
      await sql`UPDATE users SET must_change_password = TRUE WHERE id = ${u.id}`;
      flagged++;
    }
  }
  console.log(`Done. ${flagged} of ${users.length} accounts still on the default password — they must change it at next login.`);
  await sql.end();
}

migrate().catch((err) => {
  console.error("Migration failed", err);
  process.exit(1);
});
