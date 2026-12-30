"use server";
import { begin, record } from "@/lib/practice";
import { redirect } from "next/navigation";

export async function start(form: FormData) {
  const replay = form.get("mode") === "prediction";
  const id = await begin(
    replay ? "prediction" : "quiz",
    String(form.get("week")),
    form.getAll("category").map(String),
  );
  if (!id) redirect((replay ? "/replay" : "/categories") + "?empty=1");
  redirect("/quiz?play=" + id + "&n=0");
}
export async function answer(id: string, index: number, form: FormData) {
  if (!(await record(id, index, String(form.get("option")))))
    redirect("/quiz?play=" + encodeURIComponent(id) + "&n=" + index);
  redirect("/results/" + id + "?n=" + index);
}
