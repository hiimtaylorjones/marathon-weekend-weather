import type { Metadata } from "next";
import { Timeline } from "@/components/Timeline";
import { SEASON_RANGE, SeasonSoFar } from "@/components/SeasonSoFar";
import { RACE_ERA_LABEL } from "@/lib/data";

export const metadata: Metadata = { title: "Every Marathon Weekend since 1994 · Marathon Weekend Weather Odds" };

export default function HistoryPage() {
  return (
    <>
    <section className="band" id="season">
      <div className="wrap">
        <span className="era race">This winter so far</span>
        <h2>How is the El Niño showing up in Orlando this year?</h2>
        <p>
          The last 30 days at Orlando airport ({SEASON_RANGE}), next to the same 30 days before every Marathon Weekend
          since 1994.
        </p>
        <SeasonSoFar />
      </div>
    </section>
    <section className="band" id="weekends">
      <div className="wrap">
        <span className="era race">{RACE_ERA_LABEL}</span>
        <h2>Every Marathon Weekend so far</h2>
        <p>
          Newest first. Each bar runs from a day&apos;s low to its high (°F), Thursday to Sunday ending on that year&apos;s
          marathon. Teal bars had 0.10&quot; or more rain; the dashed line is 45°F. Coral outlines are strong El Niño
          winters, and a coral star means something happened at the race. Pick a year for details.
        </p>
        <Timeline />
      </div>
    </section>
    </>
  );
}
