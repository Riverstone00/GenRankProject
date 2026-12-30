import { timingSafeEqual } from "node:crypto";
import { weekly } from "@/lib/weekly/worker";
import { gameDatabase } from "@/lib/official/database";
export const maxDuration = 120;
export async function POST(request: Request) {
  const key = process.env.CRON_SECRET;
  if (
    (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") ||
    !key ||
    key.length < 32
  )
    return new Response(null, { status: 403 });
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + key);
  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  )
    return new Response(null, { status: 401 });
  try {
    const report = await weekly(gameDatabase());
    return Response.json(report, { status: report.authIssues ? 503 : 200 });
  } catch {
    return Response.json({ error: "weekly_job_failed" }, { status: 503 });
  }
}
