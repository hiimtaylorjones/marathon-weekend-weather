"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", title: "Potential Scenarios", sub: "Trying to predict race week conditions for this year" },
  { href: "/season", title: "Current El Niño Season", sub: "How this winter’s El Niño is showing up in Orlando so far" },
  { href: "/history", title: "Past Race Weekends", sub: "Every Marathon Weekend since 1994, day by day and hour by hour" },
  { href: "/gear", title: "Potential Race Impacts", sub: "Faster or slower, what race morning feels like, and how to layer" },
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
