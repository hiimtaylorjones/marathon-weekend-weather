import type { Metadata } from "next";
import { Suspense } from "react";
import { RaceImpact } from "@/components/RaceImpact";
import { getRaceForecast } from "@/lib/forecast";
import { currentOdds, likelyFromOdds } from "@/lib/oddsHistory";

export const metadata: Metadata = { title: "How the weather could change your race · Marathon Weekend Weather Odds" };

async function Guide() {
  const forecast = await getRaceForecast();
  const likely = likelyFromOdds(currentOdds(forecast));
  return <RaceImpact likely={likely} />;
}

export default function GearPage() {
  return (
    <section className="band" id="gear">
      <div className="wrap">
        <span className="era race">Race day, 2027</span>
        <h2>How the weather could change your race</h2>
        <p>
          Pick a weather scenario to see whether past races in that weather ran faster or slower, what each part of race
          morning feels like, and how to layer. The most likely scenario is picked for you.
        </p>
        <Suspense fallback={<p className="cap">Loading the latest forecast…</p>}>
          <Guide />
        </Suspense>
        <p className="cap" style={{ marginTop: 20, maxWidth: "none" }}>
          General running advice, not official race guidance. Check the race-week forecast and official race
          communications for bag, gear check and weather rules.
        </p>
      </div>
    </section>
  );
}
