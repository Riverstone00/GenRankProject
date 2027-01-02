import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { entries, home, week } from "@/lib/review/public";
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("entry");
  const entry = id ? entries.get(id) : home;
  if (!entry) return new Response(null, { status: 404 });
  const font = await readFile(
    process.cwd() +
      "/node_modules/@expo-google-fonts/nanum-gothic/800ExtraBold/NanumGothic_800ExtraBold.ttf",
  );
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          background: "#164c40",
          padding: 48,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            background: "#fffef7",
            color: "#163f37",
            fontFamily: "Nanum",
            padding: 56,
            borderTop: "16px solid #eda94f",
          }}
        >
          <div style={{ display: "flex", fontSize: 44 }}>빈칸리뷰</div>
          <div
            style={{
              display: "flex",
              fontSize: entry.title.length > 28 ? 54 : 76,
            }}
          >
            {id ? entry.title : "리뷰, 뭐라고 쓰지?"}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 30,
              borderTop: "2px solid #ced8cf",
              paddingTop: 22,
            }}
          >
            출처: GenRank.com · {week}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [{ name: "Nanum", data: font, weight: 800 }],
    },
  );
}
