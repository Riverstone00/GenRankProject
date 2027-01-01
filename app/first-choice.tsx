import { ScanFace } from "lucide-react";
import type { matchingServices } from "@/lib/similarity";
import { ShareResult } from "./share-result";
export function FirstChoice({
  matches,
  week,
  path,
}: {
  matches: ReturnType<typeof matchingServices>;
  week: string;
  path: string;
}) {
  const { names, compared, total } = matches;
  return (
    <section className="first-choice">
      <h2>
        <ScanFace size={21} aria-hidden />
        나와 첫 추천이 같은 AI
      </h2>
      {compared ? (
        <>
          <p>
            이 문제에서{" "}
            <b>
              {compared}곳 중 {names.length}곳
            </b>
            이 내가 고른 보기를 가장 먼저 추천했어요.
          </p>
          {names.length > 0 && (
            <ul>
              {names.map((name, i) => (
                <li key={i}>{name}</li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p>첫 추천을 확인할 수 있는 답변이 없어요.</p>
      )}
      <small>
        정답은 언급 수로, 일치는 보기 안의 첫 추천으로 판단해요.
        {compared < total && " 추천 순서를 판단할 수 없는 AI는 뺐어요."}
      </small>
      {compared > 0 && (
        <ShareResult
          message={`픽로그 · ${week} 기준\n이번 문제에서 AI ${compared}곳 중 ${names.length}곳과 첫 추천이 일치했어요. 당신은 어느 AI와 통할까요?\n출처: GenRank.com API`}
          path={path}
        />
      )}
    </section>
  );
}
