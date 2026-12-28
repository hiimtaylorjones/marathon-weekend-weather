import historyFile from "../../data/odds-history.json";
import oniFile from "../../data/oni-latest.json";
import { RACE_WEEKENDS, SCENARIOS, TARGET } from "./data";
import { pacificF, pacificText } from "./format";
import { outlookFor, outlookOdds, OUTLOOKS, PRODUCT_INFO, chanceText, type Outlook } from "./outlooks";
import { forecastToInput, isStrong, patternOf, rankLookalikes, type LikelyScenario } from "./scenarios";
import type { Forecast, ForecastDay, RaceWeekend, ScenarioKey } from "./types";

/**
 * One day's reading of the scenario odds, as this site showed them. Each day uses the most detailed look ahead
 * that covers all four race days:
 *
 * 1. NOAA Climate Prediction Center outlooks (3-month, January, week 3-4, 8-14 day, 6-10 day): every past race
 *    weekend counts, weighted toward the ones that match what the outlook favors (see outlooks.ts).
 * 2. Once the National Weather Service 7-day forecast covers all four race days: the share among the past race
 *    weekends that look most like that forecast (the same years the look-alike finder lists).
 *
 * With neither, the odds fall back to the race weekends in strong El Niño winters, as in the page headline.
 */
export interface OddsSnapshot {
  /** Local (Eastern) date, YYYY-MM-DD. */
  date: string;
  basis: "elnino" | "outlook" | "forecast";
  /** How many of the 4 race days the NWS forecast covered. */
  forecastDays: number;
  /** Chance of each scenario, 0 to 1, rounded to 2 places. */
  odds: Record<ScenarioKey, number>;
  /** The past race years the odds come from: the look-alikes or the strong El Niño years. Empty for outlooks, which use every race year. */
  years: number[];
  /** The outlook used, when basis is "outlook". */
  outlook?: Outlook;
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

/** The odds for `date`, from the forecast and outlooks available that morning. */
export function snapshotOdds(
  forecastDays: ForecastDay[],
  date: string,
  weekends = RACE_WEEKENDS,
  outlooks: Outlook[] = OUTLOOKS,
): OddsSnapshot {
  const byDate = TARGET.dates.map(
    (d) => forecastDays.find((f) => f.date === d) ?? { date: d, low: null, high: null, pop: null, summary: "", hourly: null },
  );
  const covered = byDate.filter((d) => d.low != null || d.high != null).length;
  const oni = { season: ONI_LATEST.season, year: ONI_LATEST.year, value: ONI_LATEST.oni };
  if (covered === TARGET.dates.length) {
    const matches = rankLookalikes(weekends, forecastToInput(byDate), TARGET.expectedOni, LOOKALIKE_COUNT);
    const years = matches.map((m) => m.weekend);
    return { date, basis: "forecast", forecastDays: covered, odds: shares(years), years: years.map((w) => w.y), oni };
  }
  const outlook = outlookFor(date, outlooks);
  if (outlook) {
    return { date, basis: "outlook", forecastDays: covered, odds: outlookOdds(outlook, weekends), years: [], outlook, oni };
  }
  const strong = weekends.filter((w) => isStrong(w.oni));
  return { date, basis: "elnino", forecastDays: covered, odds: shares(strong), years: strong.map((w) => w.y), oni };
}

/**
 * The odds the whole site shows right now: the scenario cards, the headline, the tracker and the race guide's
 * "most likely" pick. Dated by the cached forecast's fetch time, since reading the clock would break prerendering.
 * When the forecast failed, the outlooks still apply.
 */
export function currentOdds(forecast: Forecast): OddsSnapshot {
  return snapshotOdds(forecast.status === "ok" ? forecast.days : [], easternDate(new Date(forecast.fetchedAt)));
}

/** The scenario with the best odds, for the race guide. */
export function likelyFromOdds(s: OddsSnapshot): LikelyScenario {
  const key = leaderOf(s);
  return { key, source: s.basis, reason: `${Math.round(s.odds[key] * 100)}% chance, based on ${basisLabel(s)}.` };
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

function oddsLine(s: OddsSnapshot): string {
  return SCENARIOS.filter((x) => s.odds[x.key] > 0)
    .sort((a, b) => s.odds[b.key] - s.odds[a.key])
    .map((x) => `${pctText(s.odds[x.key])} ${x.short.toLowerCase()}`)
    .join("; ");
}

/** What the odds rest on, in a few words, e.g. "NOAA's January outlook (issued Dec 17)". */
export function basisLabel(s: OddsSnapshot): string {
  if (s.basis === "outlook" && s.outlook) return `NOAA's ${PRODUCT_INFO[s.outlook.product].name} (issued ${shortDate(s.outlook.issued)})`;
  if (s.basis === "forecast") return "the National Weather Service forecast";
  return "strong El Niño race years";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const shortDate = (iso: string) => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8, 10)}`;

/** The outlook's two leans in plain words, to follow "it" or the outlook's name. */
export function outlookText(o: Outlook): string {
  return `${chanceText(o.prcp, "prcp")}, and ${chanceText(o.temp, "temp")}`;
}

const sameOutlook = (a?: Outlook, b?: Outlook) => !!a && !!b && a.product === b.product && a.issued === b.issued;

function basisNote(s: OddsSnapshot): string {
  if (s.basis === "outlook" && s.outlook) return `${basisLabel(s)} ${outlookText(s.outlook)}.`;
  if (s.basis === "forecast")
    return `The National Weather Service forecast now covers all four race days. The odds come from the ${s.years.length} past race weekends that look most like it (${s.years.join(", ")}).`;
  return `No outlook covers race week, so the odds come from the ${s.years.length} race weekends in strong El Niño winters (${s.years.join(", ")}).`;
}

/** Plain-language notes on each day something changed, oldest first. */
export function oddsChanges(history: OddsSnapshot[]): OddsChange[] {
  const out: OddsChange[] = [];
  history.forEach((s, i) => {
    const prev = history[i - 1];
    if (!prev) {
      out.push({ date: s.date, text: `Tracking starts. ${basisNote(s)} Odds: ${oddsLine(s)}.` });
      return;
    }
    const notes: string[] = [];
    if (s.oni.season !== prev.oni.season || s.oni.year !== prev.oni.year || s.oni.value !== prev.oni.value) {
      notes.push(`New El Niño reading: the central Pacific is running ${pacificText(s.oni.value)} (was ${pacificF(prev.oni.value)}).`);
    }
    if (s.basis !== prev.basis || (s.basis === "outlook" && !sameOutlook(s.outlook, prev.outlook))) {
      notes.push(s.basis === "outlook" && prev.basis === "outlook" ? `New outlook. ${basisNote(s)}` : basisNote(s));
    } else if (s.basis === "forecast" && !sameYears(s.years, prev.years)) {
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

/** The last saved reading from at least `days` days before `date`. */
function readingBefore(history: OddsSnapshot[], date: string, days: number): OddsSnapshot | undefined {
  const cutoff = new Date(Date.parse(date) - days * 86_400_000).toISOString().slice(0, 10);
  return history.findLast((s) => s.date <= cutoff);
}

/** Two short sentences for the top of the page: what the odds favor today, and how that moved over the past week. */
export function oddsSummary(history: OddsSnapshot[]): string {
  const now = history.at(-1)!;
  const key = leaderOf(now);
  const tied = SCENARIOS.filter((s) => now.odds[s.key] === now.odds[key]);
  if (tied.length > 1) {
    return `The current odds are split evenly between ${tied.map((s) => s.phrase).join(" and ")}, at ${pctText(now.odds[key])} each.`;
  }
  const opening = `The current odds are predicting ${tied[0].phrase}.`;
  const before = readingBefore(history, now.date, 7);
  if (!before) return opening;
  const change = Math.round((now.odds[key] - before.odds[key]) * 100);
  // A move of a point or two is too small to call a trend.
  if (Math.abs(change) < 3) return `${opening} That chance has held steady over the past week, at ${pctText(now.odds[key])}.`;
  return `${opening} That has become ${change > 0 ? "more" : "less"} likely over the past week, ${change > 0 ? "up" : "down"} from ${pctText(before.odds[key])} to ${pctText(now.odds[key])}.`;
}
