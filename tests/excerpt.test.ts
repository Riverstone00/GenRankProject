import { test, expect } from "vitest";
import { excerpt } from "../lib/genrank/excerpt";

test("링크가 긴 스마트폰 답변에서 마크다운과 인용 번호를 제거한 후 발췌한다", () => {
  const text = excerpt(
    "선택지예요. [3] #### **삼성 갤럭시 A17** - [128GB 자급제](https://example.org/" +
      "a".repeat(300) +
      ") 배터리가 오래갑니다.",
    ["삼성 갤럭시 A17"],
  );
  expect(text).toBe(
    "선택지예요. 삼성 갤럭시 A17 - 128GB 자급제 배터리가 오래갑니다.",
  );
});
test("표와 목록에서 보이는 글자만 추출한다", () => {
  const text = excerpt(
    "### 후보\n\n|제품|평가|\n|---|---|\n|**A17**|가벼움|\n\n- https://example.com\n- [1] 가격도 저렴",
    ["A17"],
  );
  expect(text).toContain("A17 · 가벼움");
  expect(text).not.toMatch(/https|\[1\]|[#*|]/);
});
