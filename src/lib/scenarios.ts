import { HOURLY, RACE_DAYS, SCENARIOS, THRESHOLDS } from "./data";
import type { DailyObs, ForecastDay, HourlyDay, Precip, RaceWeekend, ScenarioKey } from "./types";

/** Hours covered by the hourly data, local time. */
export const HOURS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;
/** Airport readings come in about 53 minutes past the hour. */
export const OBS_OFFSET = 0.88;

export const SCENARIO_BY_KEY = Object.fromEntries(SCENARIOS.map((s) => [s.key, s])) as Record<
  ScenarioKey,
  (typeof SCENARIOS)[number]
>;

export function rainInches(p: Precip | "M"): number {
  return p === "T" || p === "M" ? 0 : p;
}

export function isWet(day: DailyObs): boolean {
  return rainInches(day[2]) >= THRESHOLDS.wetInches;
}

export function isStrong(oni: number, cutoff = THRESHOLDS.strongOni): boolean {
  return oni >= cutoff;
}

/** Sort a four-day window into one scenario, using morning lows and rain. */
export function patternOf(days: readonly DailyObs[]): ScenarioKey {
  const wet = days.some(isWet);
  const cold = days.some((d) => d[0] <= THRESHOLDS.coldLowF);
  if (wet && cold) return "front";
  if (wet) return "rain";
  if (cold) return "cold";
  return "dry";
}

export function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

export function marathonDay(w: RaceWeekend): string {
  return `Jan ${Number(w.dates[3].slice(8))}`;
}

export interface ScenarioSummary {
  key: ScenarioKey;
  years: RaceWeekend[];
  strongYears: RaceWeekend[];
  share: number;
  /** Typical low, high and share of wet years for each race day. */
  typical: { low: number; high: number; wetShare: number }[];
}

export function summarizeScenarios(weekends: RaceWeekend[]): ScenarioSummary[] {
  return SCENARIOS.map(({ key }) => {
    const years = weekends.filter((w) => patternOf(w.d) === key);
    const typical = RACE_DAYS.map((_, i) => ({
      low: years.length ? Math.round(median(years.map((y) => y.d[i][0]))) : NaN,
      high: years.length ? Math.round(median(years.map((y) => y.d[i][1] ?? NaN).filter(Number.isFinite))) : NaN,
      wetShare: years.length ? years.filter((y) => isWet(y.d[i])).length / years.length : 0,
    }));
    return {
      key,
      years,
      strongYears: years.filter((y) => isStrong(y.oni)),
      share: weekends.length ? years.length / weekends.length : 0,
      typical,
    };
  });
}

/** Flags that use afternoon highs without changing the scenario. */
export function heatFlags(w: RaceWeekend): string[] {
  const flags: string[] = [];
  if (w.d.some((d) => (d[1] ?? 0) >= THRESHOLDS.hotHighF)) flags.push(`Afternoon high of ${THRESHOLDS.hotHighF}°F or more`);
  if (w.d.some((d) => d[1] != null && d[1] <= THRESHOLDS.coolHighF))
    flags.push(`A day that stayed at ${THRESHOLDS.coolHighF}°F or below`);
  return flags;
}

export interface HourlySeries extends HourlyDay {
  y: number;
}

export function hourlyFor(weekends: RaceWeekend[], dayIndex: number): HourlySeries[] {
  return weekends.flatMap((w) => {
    const h = HOURLY[w.dates[dayIndex]];
    return h ? [{ y: w.y, ...h }] : [];
  });
}

/** The race window for a day: the coming race's window when it differs, otherwise the past one. */
export function raceWindow(dayIndex: number, upcoming = false): { window: [number, number]; windowNote: string } {
  const d = RACE_DAYS[dayIndex];
  return upcoming && d.upcoming ? d.upcoming : { window: d.window, windowNote: d.windowNote };
}

/** Index into HOURS of the last reading inside a race window. */
export function windowEndIndex(dayIndex: number, upcoming = false): number {
  const end = raceWindow(dayIndex, upcoming).window[1];
  return Math.min(HOURS.length - 1, Math.round(end - HOURS[0] - OBS_OFFSET));
}

export interface HourlyReadout {
  startTemp: number | null;
  endTemp: number | null;
  endHour: number;
  yearsWithRain: number;
  yearsWithThunder: number;
  startDewPoint: number | null;
  years: number;
  /** Typical temperature when the middle finisher crosses the line, when that time is known. */
  typicalFinishTemp: number | null;
}

export function hourlyReadout(series: HourlySeries[], dayIndex: number, upcoming = false): HourlyReadout {
  const end = windowEndIndex(dayIndex, upcoming);
  const tf = RACE_DAYS[dayIndex].typicalFinish;
  const typicalAt = (k: number, field: "t" | "d") => {
    const v = series.map((s) => s[field][k]).filter((x): x is number => x != null);
    return v.length ? Math.round(median(v)) : null;
  };
  const inWindow = (s: HourlySeries) => s.f.slice(0, end + 1);
  return {
    startTemp: typicalAt(0, "t"),
    endTemp: typicalAt(end, "t"),
    endHour: HOURS[end] + 1,
    yearsWithRain: series.filter((s) => /[rT]/.test(inWindow(s))).length,
    yearsWithThunder: series.filter((s) => inWindow(s).includes("T")).length,
    startDewPoint: typicalAt(0, "d"),
    years: series.length,
    typicalFinishTemp: tf == null ? null : typicalAt(Math.min(HOURS.length - 1, Math.round(tf - HOURS[0] - OBS_OFFSET)), "t"),
  };
}

export interface Match {
  weekend: RaceWeekend;
  /** Average miss in °F per day, or ONI distance when matching on El Niño only. */
  score: number;
  mode: "oni" | "weather";
}

export interface ForecastInput {
  low: number | null;
  high: number | null;
  wet: boolean;
}

/** Penalty, in °F, for a rain mismatch on one day. */
const RAIN_MISS_F = 6;

/**
 * Rank past weekends by closeness to a forecast. Lows count fully, highs at half weight.
 * With no forecast values, rank by closeness of El Niño strength instead.
 */
export function rankLookalikes(
  pool: RaceWeekend[],
  input: ForecastInput[],
  expectedOni: number,
  limit = 6,
): Match[] {
  const given = input.filter((x) => x.low != null || x.high != null).length;
  const scored: Match[] = pool.map((w) => {
    if (!given) return { weekend: w, score: Math.abs(w.oni - expectedOni), mode: "oni" };
    let total = 0;
    let days = 0;
    input.forEach((x, i) => {
      if (x.low == null && x.high == null) return;
      let err = 0;
      let weight = 0;
      if (x.low != null) {
        err += Math.abs(w.d[i][0] - x.low);
        weight += 1;
      }
      const hi = w.d[i][1];
      if (x.high != null && hi != null) {
        err += Math.abs(hi - x.high) * 0.5;
        weight += 0.5;
      }
      total += (weight ? err / weight : 0) + (x.wet !== isWet(w.d[i]) ? RAIN_MISS_F : 0);
      days += 1;
    });
    return { weekend: w, score: total / days, mode: "weather" };
  });
  return scored.sort((a, b) => a.score - b.score).slice(0, limit);
}

/** Turn a live forecast into matcher input. Rain counts when the chance is 50% or more. */
export function forecastToInput(days: ForecastDay[]): ForecastInput[] {
  return days.map((d) => ({ low: d.low, high: d.high, wet: (d.pop ?? 0) >= 50 }));
}

export interface LikelyScenario {
  key: ScenarioKey;
  /** Why this one is picked, for display. */
  reason: string;
  source: "forecast" | "history";
}

/**
 * The scenario to highlight right now. Once the live forecast reaches race week, sort its days the same way as past
 * weekends (rain chance of 50% or more counts as wet). Before then, use the most common pattern in strong El Niño
 * race years.
 */
export function likelyScenario(weekends: RaceWeekend[], forecast: ForecastDay[] | null): LikelyScenario {
  const days = (forecast ?? []).filter((d) => d.low != null || d.pop != null);
  if (days.length) {
    const wet = days.some((d) => (d.pop ?? 0) >= 50);
    const cold = days.some((d) => d.low != null && d.low <= THRESHOLDS.coldLowF);
    const key: ScenarioKey = wet && cold ? "front" : wet ? "rain" : cold ? "cold" : "dry";
    return {
      key,
      source: "forecast",
      reason: `The National Weather Service forecast for ${days.length} of the 4 race days fits this pattern.`,
    };
  }
  const strong = weekends.filter((w) => isStrong(w.oni));
  const counts = SCENARIOS.map((s) => ({ key: s.key, n: strong.filter((w) => patternOf(w.d) === s.key).length })).sort(
    (a, b) => b.n - a.n,
  );
  const top = counts[0];
  return {
    key: top.key,
    source: "history",
    reason: `${top.n} of the ${strong.length} race weekends in strong El Niño winters (${strong
      .filter((w) => patternOf(w.d) === top.key)
      .map((w) => w.y)
      .join(", ")}) had this pattern. This switches to the live forecast once it reaches race week.`,
  };
}
