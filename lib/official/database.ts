import { readFileSync } from "node:fs";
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

let pool: ReturnType<typeof localDatabase> | undefined;
export function gameDatabase() {
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production")
    throw Error("Preview excluded");
  if (!pool) {
    if (process.env.VERCEL_ENV === "production") {
      const url = process.env.GAME_DATABASE_URL;
      if (!url) throw Error("Production database not configured");
      pool = postgres(url, {
        ssl: {
          ca: readFileSync(
            process.cwd() + "/supabase/prod-ca-2021.crt",
            "utf8",
          ),
          rejectUnauthorized: true,
        },
        prepare: false,
        max: 2,
        idle_timeout: 10,
        connect_timeout: 5,
      });
    } else pool = localDatabase();
  }
  return pool;
}
