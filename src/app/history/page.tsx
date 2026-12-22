import type { Metadata } from "next";
import { Timeline } from "@/components/Timeline";
import { RACE_ERA_LABEL } from "@/lib/data";

export const metadata: Metadata = { title: "Every Marathon Weekend since 1994 · Marathon Weekend Weather Odds" };

export default function HistoryPage() {
  return (
    <section className="band" id="weekends">
      <div className="wrap">
        <span className="era race">{RACE_ERA_LABEL}</span>
        <h2>Every Marathon Weekend so far</h2>
        <p>
          Newest first. Each bar runs from a day&apos;s low to its high (°F), Thursday to Sunday ending on that year&apos;s
          marathon. Pick a year for details.
        </p>
        <Timeline />
      </div>
    </section>
  );
}
