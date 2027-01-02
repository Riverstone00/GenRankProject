import { site } from "@/lib/site";
import { entries } from "@/lib/review/public";
export default function sitemap() {
  return ["", ...entries.keys()].map((path) => ({
    url: site + "/review" + (path ? "/" + path : ""),
  }));
}
