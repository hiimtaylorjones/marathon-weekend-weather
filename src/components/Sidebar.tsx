"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", title: "Potential scenarios", sub: "What 2027 could look like, and which past year it may match" },
  { href: "/history", title: "Historical data", sub: "Every Marathon Weekend since 1994, day by day and hour by hour" },
  { href: "/gear", title: "Weather Gear Guidance", sub: "What to pack for each race, and how it changes with the weather" },
] as const;

export function Sidebar() {
  const path = usePathname();
  return (
    <nav className="side" aria-label="Dashboard sections">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className="tab" aria-current={path === t.href ? "page" : undefined}>
          <b>{t.title}</b>
          <span>{t.sub}</span>
        </Link>
      ))}
    </nav>
  );
}
