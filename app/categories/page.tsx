import { publicMeta } from "@/lib/public-pages";
export const metadata = publicMeta("categories");
import { available, catalog, dateLabel, topics } from "@/lib/practice";
import { start } from "../actions";
import {
  Check,
  Coffee,
  Gamepad2,
  Smartphone,
  Headphones,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function Categories({
  searchParams,
}: {
  searchParams: Promise<{ empty?: string; category?: string }>;
}) {
  const selected = (await searchParams).category;
  const rows = await catalog(),
    week = rows[0]?.responses.week ?? "";
  const items = available(rows, "quiz", week);
  return (
    <main className="sheet">
      <div className="kicker">이번 주 퀴즈 · 연습</div>
      <h1>관심 분야를 골라 주세요</h1>
      <p>
        {week && "기준: " + dateLabel(week) + " · "}여러 분야를 선택할 수
        있어요. 공식 점수에는 반영되지 않아요. 로그인하면 첫 선택이 AI 유사도에
        반영돼요.
      </p>
      {(await searchParams).empty && (
        <p role="alert">출제 가능한 분야를 하나 이상 선택해 주세요.</p>
      )}
      {items.length ? (
        <form action={start}>
          <input type="hidden" name="week" value={week} />
          <div className="stack">
            {Object.entries(topics).map(([key, name], i) => {
              const list = items.filter((a) => a.base.category === key);
              const Icon = [Coffee, Gamepad2, Smartphone, Headphones][i];
              return (
                <label className="pick" key={key}>
                  <input
                    type="checkbox"
                    name="category"
                    value={key}
                    defaultChecked={!!list.length && selected === key}
                    disabled={!list.length}
                  />
                  <Icon />
                  <span>
                    <b>
                      {name} · {list.length}문제
                    </b>
                    <small>
                      {list[0]?.base.prompt ??
                        "지금은 출제 가능한 문제가 없어요"}
                    </small>
                  </span>
                  <i>
                    <Check size={17} />
                  </i>
                </label>
              );
            })}
          </div>
          <button className="action wide">
            선택한 분야로 시작 <ArrowRight />
          </button>
        </form>
      ) : (
        <p className="box">
          출제할 수 있는 자료를 준비하고 있어요. 잠시 후 다시 확인해 주세요.
        </p>
      )}
      <Link className="sub" href="/replay">
        지난 기록으로 연습하기
      </Link>
    </main>
  );
}
