import sample from "@/lib/review/sample.json";
import Editor from "./editor";
export const metadata = {
  title: "빈칸리뷰",
  description:
    "카페와 식당에서 직접 확인한 사실을 골라 리뷰 초안을 작성해 보세요.",
  robots: { index: false },
};
export default function Page() {
  return <Editor data={sample} />;
}
