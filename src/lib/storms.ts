/**
 * Thunder and race changes.
 *
 * What past Marathon Weekends show: runDisney has acted on the forecast the day before, not on the first
 * thunder. So the live check asks how likely thunder is during race hours.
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
 * Chance of thunder, in percent, at which to treat a race change as a real possibility. An archived forecast model
 * (GFS MOS, airport, run the morning before) had 26% for the 2017 half and 13% for the 2024 half, the two that were
 * changed, and mostly 0-9% on the other days checked. It also had 20% for
 * the 2008 marathon and 18% for Thursday of 2011, with no change found.
 * So 10% means "possible", not "likely", and two races are too few to call it more than a rule of thumb.
 */
export const THUNDER_POSSIBLE = 10;
export const THUNDER_WATCH = 5;

export type StormRisk = "low" | "watch" | "possible";

export interface StormOutlook {
  risk: StormRisk;
  /** Highest chance of thunder in any race hour, 0-100. */
  chance: number;
}

/** The forecast chance of thunder during race hours. Null when it doesn't cover every race hour yet. */
export function stormOutlook(day: ForecastDay | null | undefined, dayIndex: number): StormOutlook | null {
  const [start, end] = raceWindow(dayIndex, true).window;
  // Forecast hours run from the top of the hour, so 4:30 falls in the 4 AM hour and a 9:00 finish ends with the 8 AM hour.
  const inRace = HOURS.flatMap((h, k) => (h + 1 > start && h < end ? [day?.thunder?.[k] ?? null] : []));
  const known = inRace.filter((v): v is number => v != null);
  if (known.length < inRace.length) return null;
  const chance = Math.max(...known);
  return { risk: chance >= THUNDER_POSSIBLE ? "possible" : chance >= THUNDER_WATCH ? "watch" : "low", chance };
}

/** Past thunder during race hours: how many years, and for a single year, when. */
export function pastThunder(series: HourlySeries[], dayIndex: number, upcoming = false) {
  const end = windowEndIndex(dayIndex, upcoming);
  const hours = (s: HourlySeries) => [...s.f.slice(0, end + 1)].flatMap((c, k) => (c === "T" ? [hourLabel(HOURS[k] + 1)] : []));
  return { years: series.filter((s) => hours(s).length).length, of: series.length, hours: series.length === 1 ? hours(series[0]) : [] };
}
