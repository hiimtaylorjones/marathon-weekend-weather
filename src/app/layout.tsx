import type { Metadata } from "next";
import { Bowlby_One, Rubik } from "next/font/google";
import { Sidebar } from "@/components/Sidebar";
import { SiteInfo } from "@/components/SiteInfo";
import { RACE_WEEKENDS } from "@/lib/data";
import { Analytics } from "@vercel/analytics/next"
import "./globals.css";
import "./theme.css";

const body = Rubik({ variable: "--font-body", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const cond = Bowlby_One({ variable: "--font-cond", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "Marathon Weekend Weather Odds",
  description:
    "Weather scenarios, odds and look-alike years for Walt Disney World Marathon Weekend, built from every race weekend since 1994. An independent fan project.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${cond.variable}`}>
      <body>
        <header className="band top">
          <div className="wrap">
            <h1>How will Marathon Weekend 2027 feel?</h1>
            <p className="lede">
              Four pre-dawn starts, Thursday January 7 to Sunday January 10, in what may be the strongest El Niño on
              record. The race has run since 1994, so this page is built on the {RACE_WEEKENDS.length} Marathon Weekends that actually
              happened.
            </p>
            <div className="facts">
              <span>
                <b>5K</b> Thu Jan 7
              </span>
              <span>
                <b>10K</b> Fri Jan 8
              </span>
              <span>
                <b>Half</b> Sat Jan 9
              </span>
              <span>
                <b>Marathon</b> Sun Jan 10
              </span>
              <span>First starts 4:30 AM, EPCOT</span>
            </div>
          </div>
        </header>
        <div className="shell">
          <Sidebar />
          <main className="views">{children}</main>
        </div>
        <footer className="band foot">
          <div
            className="wrap"
            style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px 24px" }}
          >
            <div>
              <p style={{ margin: 0 }}>
                Made with{" "}
                <span role="img" aria-label="love" style={{ color: "var(--coral)" }}>
                  ♥
                </span>{" "}
                by{" "}
                <a href="https://hiimtaylorjones.com" style={{ color: "#f7ecd4", fontWeight: 600 }}>
                  hiimtaylorjones
                </a>
              </p>
              <p style={{ margin: "4px 0 0", fontSize: 13 }}>
                An independent fan project, not affiliated with or endorsed by Disney or runDisney.
              </p>
            </div>
            <SiteInfo />
          </div>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
