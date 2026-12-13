import postgres from "postgres";
import "dotenv/config";

const DATABASE_URL = process.env.DATABASE_URL;

const sql = postgres(DATABASE_URL, { ssl: "require" });

export function cleanParsedData(pd) {
  if (!pd) return {};
  let curr = pd;

  if (typeof curr === "object" && curr !== null && !curr.y1 && curr["0"] !== undefined) {
    const keys = Object.keys(curr)
      .filter((k) => /^\d+$/.test(k))
      .sort((a, b) => Number(a) - Number(b));
    curr = keys.map((k) => curr[k]).join("");
  }

  let attempts = 15;
  while (typeof curr === "string" && attempts-- > 0) {
    try {
      const parsed = JSON.parse(curr);
      curr = parsed;
      if (typeof curr === "object" && curr !== null && !curr.y1 && curr["0"] !== undefined) {
        const keys = Object.keys(curr)
          .filter((k) => /^\d+$/.test(k))
          .sort((a, b) => Number(a) - Number(b));
        curr = keys.map((k) => curr[k]).join("");
      }
    } catch {
      break;
    }
  }

  if (typeof curr === "object" && curr !== null && !Array.isArray(curr)) {
    const cleanObj = {};
    if (curr.y1) cleanObj.y1 = curr.y1;
    if (curr.y2) cleanObj.y2 = curr.y2;
    if (curr.y3) cleanObj.y3 = curr.y3;
    if (curr.y4) cleanObj.y4 = curr.y4;
    return cleanObj;
  }

  return {};
}

async function migrateAndClean() {
  console.log("=== Cleaning character index keys from progression_data ===");
  const allBranches = await sql`SELECT id, college_code, course, progression_data FROM branches`;

  let updatedCount = 0;
  for (const b of allBranches) {
    const cleaned = cleanParsedData(b.progression_data);
    await sql`
      UPDATE branches 
      SET progression_data = ${sql.json(cleaned)}
      WHERE id = ${b.id}
    `;
    updatedCount++;
  }
  console.log(`Cleaned progression_data for ${updatedCount} branches.`);

  const lendiBranches = await sql`SELECT id, level, course, intake, joined, progression_data FROM branches WHERE college_code = 'JNTUV-004'`;
  console.log("\nLendi College (JNTUV-004) sample branch after pure cleanup:");
  if (lendiBranches.length > 0) {
    console.log("Course:", lendiBranches[0].course);
    console.log("progression_data content:", JSON.stringify(lendiBranches[0].progression_data));
  }

  await sql.end();
  console.log("\n=== Pure cleanup completed successfully ===");
}

migrateAndClean().catch(console.error);
