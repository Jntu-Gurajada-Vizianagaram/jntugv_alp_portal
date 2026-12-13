import postgres from "postgres";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config();

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const sql = postgres(dbUrl, {
  ssl: "require",
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
});

async function run() {
  console.log("1. Creating users table if not exists...");
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      college_code TEXT REFERENCES colleges(code) ON DELETE CASCADE,
      contact_email TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;
  await sql`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS failed_attempts INT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ
  `;
  console.log("users table verified.");

  // 2. Ensure Super Admin exists
  const superadminHash = await bcrypt.hash("admin123", 10);
  const [existingAdmin] = await sql`SELECT id FROM users WHERE username = 'superadmin'`;
  if (!existingAdmin) {
    await sql`
      INSERT INTO users (username, password_hash, role, contact_email, must_change_password)
      VALUES ('superadmin', ${superadminHash}, 'SUPER_ADMIN', 'admin@jntugv.edu.in', TRUE)
    `;
    console.log("Created 'superadmin' user.");
  } else {
    console.log("'superadmin' user already exists.");
  }

  // 3. Seed College Admins for all colleges in colleges table
  const colleges = await sql`SELECT code, name, email FROM colleges`;
  console.log(`Found ${colleges.length} colleges. Ensuring college user accounts...`);

  let createdCount = 0;
  for (const c of colleges) {
    const [existing] = await sql`SELECT id FROM users WHERE username = ${c.code}`;
    if (!existing) {
      // Default initial password: <code + 123> (e.g. 02123)
      const defaultPass = `${c.code}123`;
      const passHash = await bcrypt.hash(defaultPass, 10);
      await sql`
        INSERT INTO users (username, password_hash, role, college_code, contact_email, must_change_password)
        VALUES (${c.code}, ${passHash}, 'COLLEGE_ADMIN', ${c.code}, ${c.email || null}, TRUE)
      `;
      createdCount++;
    }
  }

  console.log(`Seeding complete. Created ${createdCount} new college admin user accounts.`);
  await sql.end();
}

run().catch((err) => {
  console.error("Error creating and seeding users:", err);
  process.exit(1);
});
