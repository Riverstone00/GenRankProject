"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { History } from "lucide-react";

const links = [
  ["/categories", "연습"],
  ["/official", "공식전"],
  ["/predict", "예측"],
  ["/leaderboard", "랭킹"],
  ["/me/similarity", "닮은 AI"],
  ["/replay", "과거 체험"],
];
export function Navigation() {
  const path = usePathname();
  return (
    <nav aria-label="주요 메뉴">
      {links.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={path === href ? "page" : undefined}
        >
          {href === "/replay" && <History size={17} aria-hidden />}
          {label}
        </Link>
      ))}
    </nav>
  );
}
