import { Suspense } from "react";
import { ElNinoExplainer } from "@/components/ElNinoExplainer";
import { LookalikeFinder } from "@/components/LookalikeFinder";
import { OddsTracker } from "@/components/OddsTracker";
import { ScenarioBoards } from "@/components/ScenarioBoards";
import { CLIMATE, SCENARIOS, TARGET } from "@/lib/data";
import { getRaceForecast } from "@/lib/forecast";
import { currentOdds, historyWithToday, leaderOf, oddsSummary } from "@/lib/oddsHistory";
import { forecastToInput, isStrong, patternOf } from "@/lib/scenarios";
import type { ScenarioKey } from "@/lib/types";

const strongClimate = CLIMATE.filter((c) => isStrong(c.oni));
const climateCounts = Object.fromEntries(
  SCENARIOS.map((s) => [s.key, strongClimate.filter((c) => patternOf(c.d) === s.key).length]),
) as Record<ScenarioKey, number>;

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
          <span className="era race" style={{ textTransform: "uppercase" }}>Current prediction</span>
          <h2 style={{ textTransform: "uppercase" }}>
            {tied.map((s) => s.name).join(" or ")}
          </h2>
          <p className="cap" style={{ maxWidth: "none" }}>
            {oddsSummary(historyWithToday(now))}
          </p>
          <div className="key" style={{ margin: "0 0 14px", alignItems: "center" }}>
            <span>
              <span className="yr s">2024</span>A strong El Niño winter
            </span>
            <span>
              <span className="yr">2023</span>Other race years
            </span>
          </div>
          <ScenarioBoards odds={now.odds} climateCounts={climateCounts} climateTotal={strongClimate.length} forecastHourly={hourly} />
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
