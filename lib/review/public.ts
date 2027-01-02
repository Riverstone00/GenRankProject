import type { Metadata } from "next";
import { site } from "@/lib/site";
import data from "./sample.json";
type Row = (typeof data.samples)[number];
type Entry = {
  title: string;
  description: string;
  rows: Row[];
  place?: Row["places"][number];
};
export const entries = new Map<string, Entry>();
export const week = data.week;
export const source = (r: Row) =>
  "https://www.genrank.com/ko-kr/q/" + r.slug + "?week=" + week;
export const placeKey = (r: Row, id: string) => "place/" + r.slug + "-" + id;
export const home = {
  title: "카페·음식점 리뷰 쓰기",
  description:
    "리뷰 첫 문장이 막힐 때, GenRank 추천 답변에서 찾은 질문에 직접 경험한 내용만 골라 나만의 리뷰를 작성하세요.",
  rows: data.samples,
};
for (const kind of ["cafes", "dining"]) {
  const label = kind === "cafes" ? "카페" : "음식점";
  const rows = data.samples.filter((r) => r.kind === kind);
  if (!rows.length) continue;
  entries.set("category/" + kind, {
    title: label + " 리뷰 작성 가이드",
    description:
      rows.length +
      "개 지역의 " +
      label +
      " 추천 답변을 비교하고 방문 중 확인할 리뷰 소재를 찾아보세요.",
    rows,
  });
  for (const r of rows) {
    const name = r.label + " " + label;
    entries.set("question/" + r.slug, {
      title: name + " 추천 답변 분석",
      description:
        name +
        " 추천 답변 " +
        r.total +
        "개에서 찾은 표현과 매장별 언급 기록을 확인하세요.",
      rows: [r],
    });
    for (const place of r.places) {
      entries.set(placeKey(r, place.id), {
        title: place.name + " · " + name + " 리뷰 소재",
        description:
          name +
          " 추천 답변 " +
          r.total +
          "개 중 " +
          place.name +
          " 언급 " +
          place.count +
          "개. 직접 확인할 질문을 골라 방문 후기를 작성하세요.",
        rows: [r],
        place,
      });
    }
  }
}
export function meta(path = ""): Metadata {
  const entry = path ? entries.get(path) : home;
  if (!entry) return { robots: { index: false } };
  const title = entry.title + " | 빈칸리뷰",
    description = entry.description;
  const url = site + "/review" + (path ? "/" + path : "");
  const images = [
    site + "/review/card" + (path ? "?entry=" + encodeURIComponent(path) : ""),
  ];
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: process.env.VERCEL_ENV !== "preview" },
    openGraph: {
      title,
      description,
      url,
      images,
      locale: "ko_KR",
      siteName: "빈칸리뷰",
      type: "website",
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
