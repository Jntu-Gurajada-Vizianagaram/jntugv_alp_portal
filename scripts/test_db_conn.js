import postgres from "postgres";
import "dotenv/config";

console.log("Testing connection to:", process.env.DATABASE_URL);

// Test 1: Pooler URL with connect_timeout & ssl settings
async function testPooler() {
  console.log("\n--- Test 1: Pooler URL with custom postgres settings ---");
  try {
    const sql = postgres(process.env.DATABASE_URL, {
      connect_timeout: 15,
      idle_timeout: 20,
      max: 10,
      ssl: "require",
    });
    const res = await sql`SELECT NOW(), COUNT(*) FROM colleges`;
    console.log("SUCCESS Pooler:", res);
    await sql.end();
  } catch (err) {
    console.error("FAIL Pooler:", err.message);
  }
}

// Test 2: Direct URL (removing -pooler)
async function testDirect() {
  console.log("\n--- Test 2: Direct URL ---");
  const directUrl = process.env.DATABASE_URL.replace("-pooler.", ".");
  console.log("Direct URL:", directUrl);
  try {
    const sql = postgres(directUrl, {
      connect_timeout: 15,
      idle_timeout: 20,
      max: 10,
      ssl: "require",
    });
    const res = await sql`SELECT NOW(), COUNT(*) FROM colleges`;
    console.log("SUCCESS Direct:", res);
    await sql.end();
  } catch (err) {
    console.error("FAIL Direct:", err.message);
  }
}

async function run() {
  await testPooler();
  await testDirect();
}

run();
