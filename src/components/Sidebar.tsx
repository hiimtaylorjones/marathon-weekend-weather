"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", title: "Potential scenarios", sub: "What 2027 could look like, and which past year it may match" },
  { href: "/season", title: "Current El Niño season", sub: "How this winter’s El Niño is showing up in Orlando so far" },
  { href: "/history", title: "Past race weekends weather", sub: "Every Marathon Weekend since 1994, day by day and hour by hour" },
  { href: "/gear", title: "Weather and your race", sub: "Faster or slower, what race morning feels like, and how to layer" },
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
