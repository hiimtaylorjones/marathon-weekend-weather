import type { Metadata } from "next";
import { SEASON_RANGE, SeasonSoFar } from "@/components/SeasonSoFar";

export const metadata: Metadata = { title: "Current El Niño season · Marathon Weekend Weather Odds" };

export default function SeasonPage() {
  return (
    <section className="band" id="season">
      <div className="wrap">
        <span className="era race">This season so far</span>
        <h2>How is the El Niño showing up in Orlando this year?</h2>
        <p>
          The latest 30 days at Orlando airport ({SEASON_RANGE}), next to the same dates in every race season since 1994.
          Updated daily until race week.
        </p>
        <SeasonSoFar />
      </div>
    </section>
  );
}
