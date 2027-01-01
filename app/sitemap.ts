import { site } from "@/lib/site";
import { paths } from "@/lib/archive";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  return [
    "",
    "/archive",
    "/categories",
    "/replay",
    "/leaderboard",
    ...(await paths()),
  ].map((path) => ({
    url: site + path,
  }));
}
