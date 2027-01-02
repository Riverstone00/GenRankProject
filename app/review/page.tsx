import sample from "@/lib/review/sample.json";
import { entries, meta } from "@/lib/review/public";
import Editor from "./editor";
export const metadata = meta();
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const from = (await searchParams).from;
  const entry = from ? entries.get(from) : undefined;
  return (
    <Editor
      data={sample}
      initial={{
        kind: entry?.rows[0].kind,
        region: entry?.rows.length === 1 ? entry.rows[0].region : "",
        place: entry?.place?.id,
      }}
    />
  );
}
