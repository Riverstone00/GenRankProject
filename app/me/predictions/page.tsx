import { Match } from "@/app/official/match";
export const metadata = { robots: { index: false } };
export default function Page() {
  return <Match mode="prediction" history />;
}
