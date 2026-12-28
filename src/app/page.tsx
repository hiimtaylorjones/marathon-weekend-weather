import { Suspense } from "react";
import { ElNinoExplainer } from "@/components/ElNinoExplainer";
import { LookalikeFinder } from "@/components/LookalikeFinder";
import { OddsTracker } from "@/components/OddsTracker";
import { ScenarioBoards } from "@/components/ScenarioBoards";
import { CLIMATE, RACE_ERA_LABEL, RACE_WEEKENDS, SCENARIOS, TARGET } from "@/lib/data";
import { getRaceForecast } from "@/lib/forecast";
import { basisLabel, currentOdds, leaderOf, type OddsSnapshot } from "@/lib/oddsHistory";
import { forecastToInput, isStrong, patternOf } from "@/lib/scenarios";
import type { ScenarioKey } from "@/lib/types";

const strongRace = RACE_WEEKENDS.filter((w) => isStrong(w.oni));
const strongClimate = CLIMATE.filter((c) => isStrong(c.oni));
const climateShare = Object.fromEntries(
  SCENARIOS.map((s) => [s.key, strongClimate.filter((c) => patternOf(c.d) === s.key).length / strongClimate.length]),
) as Record<ScenarioKey, number>;

/** Which past race weekends today's odds come from; it changes with what the odds are based on. */
function oddsSource(now: OddsSnapshot): string {
  if (now.basis === "forecast") return `The odds come from the ${now.years.length} past race weekends that look most like it (${now.years.join(", ")})`;
  if (now.basis === "outlook")
    return `The odds use all ${RACE_WEEKENDS.length} race weekends since 1994, with the ones that fit the latest outlook counting more`;
  return `The odds come from the ${now.years.length} race weekends in strong El Niño winters`;
}

async function LiveSections() {
  const forecast = await getRaceForecast();
  const ok = forecast.status === "ok" && forecast.days.length > 0;
  const hourly = ok
    ? TARGET.dates.map(
        (date) => forecast.days.find((d) => d.date === date)?.hourly ?? null,
      )
    : undefined;
  const input = ok
    ? forecastToInput(
        TARGET.dates.map(
          (date) => forecast.days.find((d) => d.date === date) ?? { date, low: null, high: null, pop: null, summary: "", hourly: null },
        ),
      )
    : null;
  // One set of odds for the cards, the headline and the tracker.
  const now = currentOdds(forecast);
  const lead = SCENARIOS.find((s) => s.key === leaderOf(now))!;
  const tied = SCENARIOS.filter((s) => now.odds[s.key] === now.odds[lead.key]);
  return (
    <>
      <section className="band" id="scenarios">
        <div className="wrap">
          <span className="era race">{RACE_ERA_LABEL}</span>
          <h2 style={{ textTransform: "uppercase" }}>
            Current prediction: {tied.map((s) => s.headline ?? s.name).join(" or ")}
          </h2>
          <p className="cap" style={{ maxWidth: "none" }}>
            The big number on each card is today&apos;s chance, updated every morning and based on {basisLabel(now)}.{" "}
            {oddsSource(now)}. The smaller numbers show how often that weather has happened before: across all{" "}
            {RACE_WEEKENDS.length} race weekends, in the {strongRace.length} during a strong El Niño (
            {strongRace.map((w) => w.y).join(", ")}), and in all {strongClimate.length} strong El Niño Januaries since
            1950. Temperatures are the typical morning low and afternoon high (°F).
          </p>
          <div className="key" style={{ margin: "0 0 14px", alignItems: "center" }}>
            <span>
              <span className="yr s">2024</span>A strong El Niño winter, like the one forecast for 2027
            </span>
            <span>
              <span className="yr">2023</span>Other race years
            </span>
          </div>
          <ScenarioBoards odds={now.odds} climateShare={climateShare} forecastHourly={hourly} />
          <div style={{ marginTop: 28 }}>
            <ElNinoExplainer />
            <OddsTracker today={now} forecast={forecast} />
          </div>
        </div>
      </section>
      <section className="band match" id="lookalike" style={{ background: "var(--panel)" }}>
        <LookalikeFinder initial={input} />
      </section>
    </>
  );
}

export default function PredictPage() {
  return (
    <Suspense fallback={<section className="band"><div className="wrap"><p className="cap">Loading the latest forecast…</p></div></section>}>
      <LiveSections />
    </Suspense>
  );
}
