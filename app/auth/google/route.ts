import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { returnPath } from "@/lib/auth-return";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || !/^https?:\/\/[^/]+$/.test(origin) || new URL(origin).host !== request.headers.get("host")) return new Response(null, { status: 403 });
  const next = returnPath((await request.formData()).get("next"));
  const callback = new URL("/auth/callback", origin);
  callback.searchParams.set("next", next);
  const client = await createClient();
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.href },
  });
  if (!error && data.url) return NextResponse.redirect(data.url, 303);
  const back = new URL(next, origin);
  back.searchParams.set("login", "failed");
  return new Response(null, { status: 303, headers: { Location: back.pathname + back.search } });
}
