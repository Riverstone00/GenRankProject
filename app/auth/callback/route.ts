import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { returnPath } from "@/lib/auth-return";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const back = new URL(returnPath(params.get("next")), request.nextUrl.origin);
  const code = params.get("code");
  if (code && !params.has("error")) {
    const client = await createClient();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) return new Response(null, { status: 303, headers: { Location: back.pathname + back.search } });
  }
  back.searchParams.set("login", "cancelled");
  return new Response(null, { status: 303, headers: { Location: back.pathname + back.search } });
}
