import { Suspense } from "react";
import { ElNinoExplainer } from "@/components/ElNinoExplainer";
import { ForecastPanel } from "@/components/ForecastPanel";
import { LookalikeFinder } from "@/components/LookalikeFinder";
import { OddsTracker } from "@/components/OddsTracker";
import { ScenarioBoards } from "@/components/ScenarioBoards";
import { CLIMATE, RACE_ERA_LABEL, RACE_WEEKENDS, SCENARIOS, TARGET } from "@/lib/data";
import { getRaceForecast } from "@/lib/forecast";
import { easternDate, snapshotOdds } from "@/lib/oddsHistory";
import { forecastToInput, isStrong, patternOf } from "@/lib/scenarios";
import type { ScenarioKey } from "@/lib/types";

const strongRace = RACE_WEEKENDS.filter((w) => isStrong(w.oni));
const strongClimate = CLIMATE.filter((c) => isStrong(c.oni));
const climateShare = Object.fromEntries(
  SCENARIOS.map((s) => [s.key, strongClimate.filter((c) => patternOf(c.d) === s.key).length / strongClimate.length]),
) as Record<ScenarioKey, number>;

const leader = SCENARIOS.map((s) => ({ s, n: strongRace.filter((w) => patternOf(w.d) === s.key).length })).sort(
  (a, b) => b.n - a.n,
)[0];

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
  // Today's reading for the odds tracker; skipped when the forecast failed, so a glitch doesn't look like a shift.
  // Dated by the cached forecast's fetch time: reading the clock here would break prerendering.
  const today = forecast.status === "error" ? null : snapshotOdds(forecast.days, easternDate(new Date(forecast.fetchedAt)));
  return (
    <>
      <section className="band" id="scenarios">
        <div className="wrap">
          <ForecastPanel forecast={forecast} />
          <ElNinoExplainer />
          <span className="era race">{RACE_ERA_LABEL}</span>
          <h2>
            In Strong El Niño race years, {leader.n} of {strongRace.length} weekends were {leader.s.name.toLowerCase()}
          </h2>
          <p className="cap">
            Big odds are the share of the {RACE_WEEKENDS.length} race weekends since 1994 with that pattern. Below them:
            the {strongRace.length} race weekends in Strong El Niño winters ({strongRace.map((w) => w.y).join(", ")}), and
            all {strongClimate.length} Strong El Niño Januaries since 1950. Day figures are the typical morning low and
            afternoon high (°F) on race weekends with that pattern.
          </p>
          <div className="key" style={{ margin: "0 0 14px", alignItems: "center" }}>
            <span>
              <span className="yr s">2024</span>Coral year = a Strong El Niño winter, like the one forecast for 2027
            </span>
            <span>
              <span className="yr">2023</span>Other race years
            </span>
          </div>
          <OddsTracker today={today} />
          <ScenarioBoards climateShare={climateShare} forecastHourly={hourly} />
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
