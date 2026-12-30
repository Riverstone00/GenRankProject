import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("공개 환경 변수는 Supabase 접속 주소와 게시 가능 키만 허용한다", () => {
  const template = readFileSync(".env.example", "utf8");
  expect(template.match(/^NEXT_PUBLIC_\w+/gm)?.sort()).toEqual([
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_URL"
  ]);
});
