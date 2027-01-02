import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { aggregate, regions, type Regional } from "../lib/review/aggregate";
import { genrank } from "../lib/genrank/api";
async function main() {
  const [week, dir] = process.argv.slice(2);
  if (
    !/^\d{4}-\d\d-\d\d$/.test(week) ||
    new Date(week).getUTCDay() !== 0 ||
    new Date(week).toISOString().slice(0, 10) !== week
  )
    throw Error("측정 일요일 YYYY-MM-DD 필요");
  const api = genrank(process.env.GENRANK_API_KEY ?? "");
  const samples = [];
  for (const kind of ["cafes", "dining"])
    for (const [region, label] of Object.entries(regions)) {
      const slug = "places-" + kind + "--" + region;
      const raw: Regional = dir
        ? JSON.parse(await readFile(join(dir, slug + ".json"), "utf8"))
        : await api.regional(slug, week);
      samples.push({ kind, region, label, ...aggregate(raw, slug, week) });
    }
  const file = "lib/review/sample.json";
  await writeFile(
    file + ".tmp",
    JSON.stringify({ week, samples }, null, 1) + "\n",
  );
  await rename(file + ".tmp", file);
  console.log(
    week,
    samples.length,
    "questions",
    samples.reduce((n, r) => n + r.total, 0),
    "responses",
    samples.reduce((n, r) => n + r.places.length, 0),
    "places",
  );
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
