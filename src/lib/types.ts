/** Daily precipitation: inches, or "T" for a trace. */
export type Precip = number | "T";

/** One day: [low °F, high °F, precipitation]. */
export type DailyObs = [low: number, high: number | null, precip: Precip];

/** The Thursday-to-Sunday window ending on one year's marathon. */
export interface RaceWeekend {
  y: number;
  /** NOAA CPC Oceanic Niño Index for December-February of that winter. */
  oni: number;
  /** ISO dates, Thursday to Sunday. */
  dates: [string, string, string, string];
  d: [DailyObs, DailyObs, DailyObs, DailyObs];
  note: string;
}

/** January 7-10 of a year, for climate context before the race existed. */
export interface ClimateYear {
  y: number;
  oni: number;
  src: string;
  d: [DailyObs, DailyObs, DailyObs, DailyObs];
}

/**
 * Hourly airport readings for one day, hours 4 through 14 local time
 * (observations land about 53 minutes past each hour).
 * `f` holds one flag per hour: "." dry, "r" rain or drizzle, "T" thunder.
 */
export interface HourlyDay {
  t: (number | null)[];
  d: (number | null)[];
  f: string;
}

export type ScenarioKey = "rain" | "front" | "cold" | "dry";

export interface Scenario {
  key: ScenarioKey;
  name: string;
  /** Wording that completes "The current odds are predicting ...". */
  phrase: string;
  short: string;
  color: string;
  blurb: string;
  /** What-to-bring tips. Not shown on the scenario cards for now; kept to rework into another section. */
  plan: string[];
}

export interface RaceDay {
  day: string;
  race: string;
  /** Race window in decimal local hours, e.g. 4.5 = 4:30 AM. */
  window: [number, number];
  windowNote: string;
  /** A different window for the coming race only, when the format changed. Past years keep `window`. */
  upcoming?: { window: [number, number]; windowNote: string };
}

/** What the live forecast says about one race day. */
export interface ForecastDay {
  date: string;
  low: number | null;
  high: number | null;
  /** Highest chance of precipitation across the overnight and daytime periods, 0-100. */
  pop: number | null;
  summary: string;
  /** Forecast temperature for hours 4-14, when the hourly forecast reaches this day. */
  hourly: (number | null)[] | null;
  /** Forecast wording and chance of rain for hours 4-14, alongside `hourly`. */
  hourlySky?: ({ text: string; pop: number | null } | null)[] | null;
}

export interface Forecast {
  status: "ok" | "out-of-range" | "error";
  fetchedAt: string;
  days: ForecastDay[];
  message?: string;
}
