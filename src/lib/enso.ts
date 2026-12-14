import oniLatest from "../../data/oni-latest.json";
import { RACE_WEEKENDS, THRESHOLDS } from "./data";
import { isStrong, isWet, patternOf, rainInches } from "./scenarios";
import type { RaceWeekend, ScenarioKey } from "./types";

const SEASON_NAMES: Record<string, string> = {
  DJF: "Dec to Feb",
  JFM: "Jan to Mar",
  FMA: "Feb to Apr",
  MAM: "Mar to May",
  AMJ: "Apr to Jun",
  MJJ: "May to Jul",
  JJA: "Jun to Aug",
  JAS: "Jul to Sep",
  ASO: "Aug to Oct",
  SON: "Sep to Nov",
  OND: "Oct to Dec",
  NDJ: "Nov to Jan",
};

export interface LatestOni {
  /** e.g. "Sep to Nov 2026" */
  label: string;
  value: number;
}

/** Newest three-month ONI from CPC's table, written by the daily data job (scripts/update_data.py). */
export function latestOni(): LatestOni | null {
  const { season, year, oni } = oniLatest as { season: string; year: number; oni: number };
  if (!(season in SEASON_NAMES) || !Number.isFinite(oni)) return null;
  return { label: `${SEASON_NAMES[season]} ${year}`, value: oni };
}

export interface GroupStats {
  n: number;
  /** Share of race weekends with at least one wet day. */
  wetShare: number;
  /** Share with at least one morning at or below the cold cutoff. */
  coldShare: number;
  /** Average rain per four-day weekend, inches. */
  rainPerWeekend: number;
  /** Average morning low across all four days, °F. */
  avgLow: number;
}

function stats(group: RaceWeekend[]): GroupStats {
  const n = group.length;
  const avg = (f: (w: RaceWeekend) => number) => (n ? group.reduce((s, w) => s + f(w), 0) / n : NaN);
  return {
    n,
    wetShare: avg((w) => (w.d.some(isWet) ? 1 : 0)),
    coldShare: avg((w) => (w.d.some((d) => d[0] <= THRESHOLDS.coldLowF) ? 1 : 0)),
    rainPerWeekend: avg((w) => w.d.reduce((s, d) => s + rainInches(d[2]), 0)),
    avgLow: avg((w) => w.d.reduce((s, d) => s + d[0], 0) / 4),
  };
}

export interface EnsoPoint {
  y: number;
  oni: number;
  pattern: ScenarioKey;
}

export function ensoComparison() {
  const strong = RACE_WEEKENDS.filter((w) => isStrong(w.oni));
  const other = RACE_WEEKENDS.filter((w) => !isStrong(w.oni));
  const points: EnsoPoint[] = RACE_WEEKENDS.map((w) => ({ y: w.y, oni: w.oni, pattern: patternOf(w.d) }));
  const strongest = [...strong].sort((a, b) => b.oni - a.oni);
  return { strong: stats(strong), other: stats(other), strongYears: strongest, points };
}
