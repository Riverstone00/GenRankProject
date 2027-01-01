import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { pages } from "@/lib/public-pages";
import { archiveTitle } from "@/lib/archive";
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const page = p.get("page") ?? "home";
  const kind = p.get("kind") ?? "",
    key = p.get("key") ?? "";
  let title =
    pages[
      Object.hasOwn(pages, page) ? (page as keyof typeof pages) : "home"
    ][0];
  let label = "주간 AI 추천 퀴즈";
  if (kind || key) {
    if (
      !["category", "question", "entity"].includes(kind) ||
      !key ||
      key.length > 180
    )
      return new Response(null, { status: 404 });
    const item = await archiveTitle(kind, key);
    if (!item) return new Response(null, { status: 404 });
    title = item.name;
    label =
      (kind === "category" ? "분야" : kind === "entity" ? "후보" : "질문") +
      "별 추천 기록   /   " +
      item.rows[0].week.replaceAll("-", ".");
  }
  const font = await readFile(
    process.cwd() +
      "/node_modules/@expo-google-fonts/nanum-gothic/800ExtraBold/NanumGothic_800ExtraBold.ttf",
  );
  const headline =
    Array.from(title).slice(0, 54).join("") + (title.length > 54 ? "…" : "");
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          background: "#e7e2ff",
          color: "#201c39",
          padding: "68px 78px",
          fontFamily: "Nanum",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 40,
            color: "#5937ce",
          }}
        >
          픽로그　/　{label}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              width: 760,
              fontSize:
                headline.length > 30 ? 52 : headline.length > 15 ? 69 : 86,
              lineHeight: 1.23,
              letterSpacing: "-3px",
              wordBreak: "break-all",
            }}
          >
            {headline}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: 240,
              width: 208,
              background: "#cdff73",
              color: "#201c39",
              fontSize: 172,
              borderRadius: 40,
              border: "9px solid #201c39",
              boxShadow: "12px 12px #201c39",
              transform: "rotate(9deg)",
            }}
          >
            ?
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 32 }}>출처: GenRank.com</div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [{ name: "Nanum", data: font, weight: 800 }],
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    },
  );
}
