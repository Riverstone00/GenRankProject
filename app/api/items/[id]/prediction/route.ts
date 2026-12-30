import { handle, type Context } from "@/lib/official/api";
export async function PUT(req: Request, { params }: Context) {
  return handle(req, "prediction", (await params).id);
}
