import { publicMeta } from "@/lib/public-pages";
export const metadata = publicMeta("leaderboard");
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
