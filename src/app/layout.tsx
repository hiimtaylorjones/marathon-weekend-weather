import type { Metadata } from "next";
import { Bowlby_One, Rubik } from "next/font/google";
import { Sidebar } from "@/components/Sidebar";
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
          <div className="wrap">
            <p>
              Race weekends are the Thursday to Sunday ending on each year&apos;s marathon date. Weather is from Orlando
              International Airport: a &quot;wet&quot; day has 0.10&quot; or more of rain, and a &quot;cold&quot; morning
              is 45°F or below. Strong El Niño means a December to February ONI of 1.4 or more.
            </p>
            <p>
              An independent fan project, not affiliated with or endorsed by Disney or runDisney. Historical odds are not
              a forecast; check the official forecast and race communications in the week before the race. Data: NOAA
              ACIS, hourly airport observations via the Iowa Environmental Mesonet, NOAA CPC, the National Weather Service
              API and Wikipedia&apos;s race history.
            </p>
          </div>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
