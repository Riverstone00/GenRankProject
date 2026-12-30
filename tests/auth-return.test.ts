import { test, expect } from "vitest";
import { returnPath } from "../lib/auth-return";

test("복귀할 화면과 쿼리 유지", () => {
  expect(returnPath("/predict?item=7")).toBe("/predict?item=7");
});
test.each(["https://example.org", "//example.org", "/\\example.org", "/x/..//example.org", "/auth/google", null])("외부 이동과 인증 반복 차단 %s", value => {
  expect(returnPath(value)).toBe("/");
});
