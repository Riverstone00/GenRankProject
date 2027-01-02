import { site } from "@/lib/site";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      disallow:
        process.env.VERCEL_ENV === "preview" ? "/" : ["/api/", "/auth/"],
    },
    sitemap: [site + "/sitemap.xml", site + "/review/sitemap.xml"],
  };
}
