import type { Metadata } from "next";
import { Suspense } from "react";
import { GearGuide } from "@/components/GearGuide";
import { RACE_WEEKENDS } from "@/lib/data";
import { getRaceForecast } from "@/lib/forecast";
import { likelyScenario } from "@/lib/scenarios";

export const metadata: Metadata = { title: "Weather gear guidance · Marathon Weekend Weather Odds" };

async function Guide() {
  const forecast = await getRaceForecast();
  const likely = likelyScenario(RACE_WEEKENDS, forecast.status === "ok" ? forecast.days : null);
  return <GearGuide likely={likely} />;
}

export default function GearPage() {
  return (
    <section className="band" id="gear">
      <div className="wrap">
        <span className="era race">Packing for 2027</span>
        <h2>Weather gear guidance</h2>
        <p>
          A base list for each race, then what changes under each of the four weather scenarios. The most likely one is
          picked for you; tap another to see how your bag would change. Temperatures come from past race weekends with
          the same pattern at Orlando International Airport.
        </p>
        <Suspense fallback={<p className="cap">Loading the latest forecast…</p>}>
          <Guide />
        </Suspense>
        <p className="cap" style={{ marginTop: 20 }}>
          General running advice, not official race guidance. Check the race-week forecast and official race
          communications for bag, gear check and weather rules.
        </p>
      </div>
    </section>
  );
}
