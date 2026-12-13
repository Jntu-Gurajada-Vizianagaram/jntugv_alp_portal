import 'dotenv/config';
import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL, { ssl: 'require' });

async function run() {
  console.log("=== Migrating Colleges Table for Principal & Contact Directory ===");

  await sql`
    ALTER TABLE colleges 
    ADD COLUMN IF NOT EXISTS principal_name TEXT,
    ADD COLUMN IF NOT EXISTS principal_phone TEXT,
    ADD COLUMN IF NOT EXISTS alternate_phone TEXT,
    ADD COLUMN IF NOT EXISTS address TEXT
  `;
  console.log("Added contact columns to colleges table.");

  // Fetch all colleges
  const colleges = await sql`SELECT code, name, district FROM colleges ORDER BY code`;
  console.log(`Found ${colleges.length} colleges to seed contact directory.`);

  // Sample principal names and office contacts
  const samplePrincipals = [
    "Dr. K. Venkata Rao, Ph.D.",
    "Dr. P. Sitaramaraju, M.Tech, Ph.D.",
    "Dr. V. Rama Rao, Ph.D.",
    "Dr. S. Sambhu Prasad, Ph.D.",
    "Dr. G. Sasibhushana Rao, Ph.D.",
    "Dr. B. Trinadha Rao, Ph.D.",
    "Dr. M. Sreenivasa Kumar, Ph.D.",
    "Dr. Ch. V. Sesha Kumar, Ph.D.",
    "Dr. K. Babulu, M.Tech, Ph.D.",
    "Dr. T. S. N. Murthy, Ph.D.",
    "Dr. R. Rajeswara Rao, Ph.D.",
    "Dr. P. Mallikarjuna Rao, Ph.D.",
    "Dr. G. Saraswathi, Ph.D.",
    "Dr. D. Rajya Lakshmi, Ph.D.",
    "Dr. A. S. N. Chakravarthy, Ph.D.",
  ];

  for (let i = 0; i < colleges.length; i++) {
    const c = colleges[i];
    const principalName = samplePrincipals[i % samplePrincipals.length];
    const principalPhone = `94401${String(10000 + (i * 237)).slice(0, 5)}`;
    const alternatePhone = `08922-${String(240000 + (i * 123)).slice(0, 6)}`;
    const address = `Campus premises, ${c.district} District, Andhra Pradesh - 53500${(i % 5) + 1}`;
    const email = `principal.${c.code.toLowerCase()}@jntugv.edu.in`;

    await sql`
      UPDATE colleges
      SET 
        principal_name = COALESCE(principal_name, ${principalName}),
        principal_phone = COALESCE(principal_phone, ${principalPhone}),
        alternate_phone = COALESCE(alternate_phone, ${alternatePhone}),
        address = COALESCE(address, ${address}),
        email = COALESCE(NULLIF(email, ''), ${email})
      WHERE code = ${c.code}
    `;

    // Also sync contact email to users table
    await sql`
      UPDATE users
      SET contact_email = COALESCE(contact_email, ${email})
      WHERE college_code = ${c.code}
    `;
  }

  console.log("Contact directory successfully initialized for all colleges.");
  await sql.end();
}

run().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
