import type { Metadata } from "next";
import { SEASON_RANGE, SeasonSoFar } from "@/components/SeasonSoFar";

export const metadata: Metadata = { title: "Current El Niño season · Marathon Weekend Weather Odds" };

export default function SeasonPage() {
  return (
    <section className="band" id="season">
      <div className="wrap">
        <span className="era race">Late fall, before race week</span>
        <h2>How is the El Niño showing up in Orlando this year?</h2>
        <p>
          {SEASON_RANGE} at Orlando airport, next to the same 30 days before every Marathon Weekend
          since 1994.
        </p>
        <SeasonSoFar />
      </div>
    </section>
  );
}
