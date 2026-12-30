import postgres from "postgres";

export function localDatabase() {
  if (process.env.VERCEL || !process.env.PRACTICE_DB_PASSWORD)
    throw new Error("Local database required");
  return postgres({
    host: "127.0.0.1",
    port: 54322,
    database: "postgres",
    user: "postgres",
    password: process.env.PRACTICE_DB_PASSWORD,
    max: 4,
    idle_timeout: 10,
    connect_timeout: 3,
  });
}
