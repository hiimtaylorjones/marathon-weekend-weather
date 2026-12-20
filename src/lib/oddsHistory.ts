import historyFile from "../../data/odds-history.json";
import oniFile from "../../data/oni-latest.json";
import { RACE_WEEKENDS, SCENARIOS, TARGET } from "./data";
import { forecastToInput, isStrong, patternOf, rankLookalikes } from "./scenarios";
import type { ForecastDay, RaceWeekend, ScenarioKey } from "./types";

/**
 * One day's reading of the scenario odds, as this site showed them.
 *
 * Until the National Weather Service forecast reaches race week, the odds are the share of the race weekends in
 * Strong El Niño winters with each pattern (the same figures as the page headline). Once the forecast covers at
 * least one race day, they are the share among the past race weekends that look most like that forecast (the
 * same years the look-alike finder lists).
 */
export interface OddsSnapshot {
  /** Local (Eastern) date, YYYY-MM-DD. */
  date: string;
  basis: "elnino" | "forecast";
  /** How many of the 4 race days the forecast covered. */
  forecastDays: number;
  /** Share of the `years` with each pattern, 0 to 1, rounded to 2 places. */
  odds: Record<ScenarioKey, number>;
  /** The past race years the odds come from. */
  years: number[];
  /** Latest El Niño reading at the time. */
  oni: { season: string; year: number; value: number };
  /** True for days rebuilt later from the data the site had on that day, before daily recording began. */
  rebuilt?: boolean;
}

export const ODDS_HISTORY = historyFile as unknown as OddsSnapshot[];
const ONI_LATEST = oniFile as { season: string; year: number; oni: number };

/** How many look-alike years the forecast-based odds use (the top of the look-alike finder). */
export const LOOKALIKE_COUNT = 6;

function shares(years: RaceWeekend[]): Record<ScenarioKey, number> {
  return Object.fromEntries(
    SCENARIOS.map((s) => [
      s.key,
      years.length ? Math.round((years.filter((w) => patternOf(w.d) === s.key).length / years.length) * 100) / 100 : 0,
    ]),
  ) as Record<ScenarioKey, number>;
}

/** The date in Orlando, YYYY-MM-DD. */
export function easternDate(at = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(at);
}

/** Today's odds, from the live forecast when it reaches race week and from El Niño history otherwise. */
export function snapshotOdds(forecastDays: ForecastDay[], date: string, weekends = RACE_WEEKENDS): OddsSnapshot {
  const byDate = TARGET.dates.map(
    (d) => forecastDays.find((f) => f.date === d) ?? { date: d, low: null, high: null, pop: null, summary: "", hourly: null },
  );
  const covered = byDate.filter((d) => d.low != null || d.high != null).length;
  const oni = { season: ONI_LATEST.season, year: ONI_LATEST.year, value: ONI_LATEST.oni };
  if (!covered) {
    const strong = weekends.filter((w) => isStrong(w.oni));
    return { date, basis: "elnino", forecastDays: 0, odds: shares(strong), years: strong.map((w) => w.y), oni };
  }
  const matches = rankLookalikes(weekends, forecastToInput(byDate), TARGET.expectedOni, LOOKALIKE_COUNT);
  const years = matches.map((m) => m.weekend);
  return { date, basis: "forecast", forecastDays: covered, odds: shares(years), years: years.map((w) => w.y), oni };
}

/** The saved history, with today's live reading in place of (or after) any saved entry for today. */
export function historyWithToday(today: OddsSnapshot | null): OddsSnapshot[] {
  const saved = ODDS_HISTORY.filter((s) => !today || s.date !== today.date);
  return today ? [...saved, today].sort((a, b) => a.date.localeCompare(b.date)) : saved;
}

/** The scenario with the highest odds; ties go to the order the cards are shown in. */
export function leaderOf(s: OddsSnapshot): ScenarioKey {
  return SCENARIOS.reduce((best, x) => (s.odds[x.key] > s.odds[best] ? x.key : best), SCENARIOS[0].key);
}

export interface OddsChange {
  date: string;
  text: string;
}

const sameYears = (a: number[], b: number[]) => a.length === b.length && a.every((y, i) => y === b[i]);
const pctText = (x: number) => `${Math.round(x * 100)}%`;
const nameOf = (k: ScenarioKey) => SCENARIOS.find((s) => s.key === k)!.name.toLowerCase();
const DAY_NAMES = ["the Thursday 5K", "the Friday 10K", "the Saturday half", "the Sunday marathon"];

function oddsLine(s: OddsSnapshot): string {
  return SCENARIOS.filter((x) => s.odds[x.key] > 0)
    .sort((a, b) => s.odds[b.key] - s.odds[a.key])
    .map((x) => `${pctText(s.odds[x.key])} ${x.short.toLowerCase()}`)
    .join(", ");
}

/** Plain-language notes on each day something changed, oldest first. */
export function oddsChanges(history: OddsSnapshot[]): OddsChange[] {
  const out: OddsChange[] = [];
  history.forEach((s, i) => {
    const prev = history[i - 1];
    if (!prev) {
      out.push({
        date: s.date,
        text: `Tracking starts. With no forecast for race week yet, the odds come from the ${s.years.length} race weekends in Strong El Niño winters (${s.years.join(", ")}): ${oddsLine(s)}.`,
      });
      return;
    }
    const notes: string[] = [];
    if (s.oni.season !== prev.oni.season || s.oni.year !== prev.oni.year || s.oni.value !== prev.oni.value) {
      notes.push(`New El Niño reading: +${s.oni.value.toFixed(1)} (was +${prev.oni.value.toFixed(1)}).`);
    }
    if (s.basis === "forecast" && prev.basis === "elnino") {
      notes.push(
        `The forecast reached race week. From here the odds come from the ${s.years.length} past race weekends that look most like the forecast (${s.years.join(", ")}).`,
      );
    } else if (s.basis === "elnino" && prev.basis === "forecast") {
      notes.push("No forecast for race week today, so the odds went back to El Niño history.");
    } else if (s.basis === "forecast" && s.forecastDays > prev.forecastDays) {
      notes.push(`The forecast now reaches ${DAY_NAMES[s.forecastDays - 1]}.`);
    }
    if (s.basis === prev.basis && s.basis === "forecast" && !sameYears(s.years, prev.years)) {
      notes.push(`Closest past race weekends now: ${s.years.join(", ")}.`);
    }
    const lead = leaderOf(s);
    const prevLead = leaderOf(prev);
    const leadTied = SCENARIOS.filter((x) => s.odds[x.key] === s.odds[lead]).length > 1;
    if (lead !== prevLead && !leadTied) {
      notes.push(`Most likely changed from ${nameOf(prevLead)} to ${nameOf(lead)}.`);
    }
    const moved = SCENARIOS.some((x) => s.odds[x.key] !== prev.odds[x.key]);
    if (moved) notes.push(`Odds now: ${oddsLine(s)}.`);
    if (notes.length) out.push({ date: s.date, text: notes.join(" ") });
  });
  return out;
}
