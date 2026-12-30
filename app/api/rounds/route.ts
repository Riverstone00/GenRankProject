import { handle } from "@/lib/official/api";
export function GET(req: Request) {
  return handle(
    req,
    new URL(req.url).searchParams.get("mode") === "prediction"
      ? "prediction"
      : "quiz",
  );
}
