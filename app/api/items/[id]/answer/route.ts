import { handle, type Context } from "@/lib/official/api";
export async function POST(req: Request, { params }: Context) {
  return handle(req, "quiz", (await params).id);
}
