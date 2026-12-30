import { handle, type Context } from "@/lib/official/api";
export async function GET(req: Request, { params }: Context) {
  return handle(
    req,
    new URL(req.url).searchParams.get("mode") === "prediction"
      ? "prediction"
      : "quiz",
    (await params).id,
  );
}
