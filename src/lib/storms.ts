/**
 * Thunder and race changes.
 *
 * What past Marathon Weekends show: runDisney has acted on the forecast the day before, not on the first
 * thunder. So the live check asks whether thunderstorms are forecast during race hours, and how likely they are.
 */
import { hourLabel } from "./format";
import { HOURS, raceWindow, windowEndIndex, type HourlySeries } from "./scenarios";
import type { ForecastDay } from "./types";

/** Marathon Weekend races changed for storms, by date. */
export const STORM_CHANGES: Record<string, string> = {
  "2017-01-07":
    "runDisney cancelled the half the day before because of the lightning risk in the forecast.",
  "2024-01-06":
    "runDisney shortened the half to about 7 miles and started it 15 minutes early. It decided the day before, with lightning forecast from about 9 AM.",
};

/**
 * At this chance of storms or more, treat a race change as a real possibility. 30% is where National Weather Service
 * wording moves from "slight chance" to "chance". It is a judgment call: two changed races are too few to
 * measure a cutoff.
 */
export const STORM_CHANCE_CUTOFF = 30;

export type StormRisk = "none" | "watch" | "possible";

export interface StormOutlook {
  risk: StormRisk;
  /** Highest chance of rain in the race hours that mention thunderstorms, 0-100. */
  chance: number | null;
}

/** Whether the forecast has thunderstorms during race hours. Null when it doesn't cover every race hour yet. */
export function stormOutlook(day: ForecastDay | null | undefined, dayIndex: number): StormOutlook | null {
  const [start, end] = raceWindow(dayIndex, true).window;
  // Forecast hours run from the top of the hour, so 4:30 falls in the 4 AM hour and a 9:00 finish ends with the 8 AM hour.
  const inRace = HOURS.map((h, k) => ({ h, sky: day?.hourlySky?.[k] ?? null })).filter(({ h }) => h + 1 > start && h < end);
  if (inRace.some(({ sky }) => !sky)) return null;
  const stormy = inRace.map(({ sky }) => sky!).filter((s) => /thunder/i.test(s.text));
  if (!stormy.length) return { risk: "none", chance: null };
  const pops = stormy.map((s) => s.pop).filter((p): p is number => p != null);
  const chance = pops.length ? Math.max(...pops) : null;
  return { risk: chance != null && chance < STORM_CHANCE_CUTOFF ? "watch" : "possible", chance };
}

/** Past thunder during race hours: how many years, and for a single year, when. */
export function pastThunder(series: HourlySeries[], dayIndex: number, upcoming = false) {
  const end = windowEndIndex(dayIndex, upcoming);
  const hours = (s: HourlySeries) => [...s.f.slice(0, end + 1)].flatMap((c, k) => (c === "T" ? [hourLabel(HOURS[k] + 1)] : []));
  return { years: series.filter((s) => hours(s).length).length, of: series.length, hours: series.length === 1 ? hours(series[0]) : [] };
}
