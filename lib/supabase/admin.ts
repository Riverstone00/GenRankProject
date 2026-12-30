import "server-only";
import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  if (process.env.VERCEL_ENV === "preview") {
    throw new Error("Preview deployments cannot use the admin client.");
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Missing Supabase server credentials.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
