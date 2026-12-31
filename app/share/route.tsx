import { ImageResponse } from "next/og";
export function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const week = params.get("week") ?? "";
  const kind = params.get("kind") ?? "";
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          background: "#201c39",
          color: "white",
          padding: 75,
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", fontSize: 42, color: "#cdff73" }}>
          PICKLOG / AI QUIZ
        </div>
        <div style={{ display: "flex", fontSize: 122, fontWeight: 700 }}>
          {["entity", "category", "question"].includes(kind)
            ? kind.toUpperCase()
            : "WEEKLY PICKS"}
        </div>
        <div style={{ display: "flex", fontSize: 48, color: "#bbaaff" }}>
          {/^\d{4}-\d\d-\d\d$/.test(week) ? week : "KOREA"} · GenRank
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
