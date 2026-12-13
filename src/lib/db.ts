import postgres from "postgres";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing");
}

export const sql = postgres(process.env.DATABASE_URL, {
  connect_timeout: 15,
  idle_timeout: 20,
  max: 10,
  ssl: "require",
});
