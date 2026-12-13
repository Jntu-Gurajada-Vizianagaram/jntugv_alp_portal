// Usage: npm run dev (port 5199: npx vite dev --port 5199), then: node scripts/check_fee_visibility.cjs
require("dotenv").config({ path: [".env.local", ".env"], quiet: true });
// Checks server-rendered fee visibility per role. Run with dev server on :5199.
const crypto = require("crypto");
const OLD_HARDCODED_SECRET = "jntugv_lap_secure_session_secret_key_2025_prod_audit_hmac";
const tok = (u, secret = process.env.SESSION_SECRET) => { const d = Buffer.from(JSON.stringify({ ...u, exp: Date.now() + 3600e3 })).toString("base64url");
  return d + "." + crypto.createHmac("sha256", secret).update(d).digest("base64url"); };
const cases = [
  ["anonymous", null, 0],
  ["forged (old secret)", tok({ id: "superadmin", role: "SUPER_ADMIN", name: "x" }, OLD_HARDCODED_SECRET), 0],
  ["pending pw change", { id: "x", role: "COLLEGE_ADMIN", name: "x", collegeCode: "JNTUV-002", mustChangePassword: true }, 0],
  ["own college admin", { id: "x", role: "COLLEGE_ADMIN", name: "x", collegeCode: "JNTUV-002" }, 1],
  ["other college admin", { id: "y", role: "COLLEGE_ADMIN", name: "y", collegeCode: "JNTUV-004" }, 0],
  ["super admin", { id: "superadmin", role: "SUPER_ADMIN", name: "Super Admin" }, 1],
];
(async () => {
  let ok = true;
  for (const [label, u, expectFees] of cases) {
    const html = await (await fetch("http://localhost:5199/college/JNTUV-002", { headers: u ? { cookie: "jntugv_session=" + (typeof u === "string" ? u : tok(u)) } : {} })).text();
    const n = (html.match(/totalDemand/g) || []).length;
    const restricted = html.includes("Fee details are restricted");
    // Lock notice renders client-side after hydration, so only the data boundary is checked here.
    const pass = expectFees ? n > 0 : n === 0;
    ok &&= pass;
    console.log(`${pass ? "PASS" : "FAIL"}  ${label.padEnd(20)} feeFields=${n} lockShown=${restricted} name=${html.includes("MVGR") || html.includes("JNTUV-002")}`);
  }
  process.exit(ok ? 0 : 1);
})();
