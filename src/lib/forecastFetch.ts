/**
 * Fetching the National Weather Service forecast for race week, without any Next.js caching, so the same code
 * serves the site (through forecast.ts) and the daily odds recorder (scripts/record-odds.ts).
 */
import type { ForecastDay } from "./types";

/** EPCOT, near the race starts. */
const LAT = 28.3747;
const LON = -81.5494;
/** National Weather Service asks API clients to identify themselves. */
const USER_AGENT = "marathon-weekend-weather (github.com, race-week dashboard)";

interface NwsPeriod {
  startTime: string;
  endTime: string;
  isDaytime: boolean;
  temperature: number;
  probabilityOfPrecipitation?: { value: number | null };
  shortForecast: string;
}

async function nws<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/geo+json" },
  });
  if (!res.ok) throw new Error(`NWS ${res.status} for ${url}`);
  return (await res.json()) as T;
}

/** "2027-01-07T06:00:00-05:00" -> "2027-01-07"; NWS times for Orlando carry the local offset. */
const localDate = (iso: string) => iso.slice(0, 10);
const localHour = (iso: string) => Number(iso.slice(11, 13));

const RACE_HOURS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

/** One stretch of a forecast grid layer: a UTC start and a length, e.g. "2027-01-04T12:00:00+00:00/PT6H". */
interface GridValue {
  validTime: string;
  value: number | null;
}

/** The grid value covering a local (Eastern Standard Time, as race week always is) hour. */
export function gridValueAt(values: GridValue[], date: string, hour: number): number | null {
  const at = Date.parse(`${date}T${String(hour).padStart(2, "0")}:00:00-05:00`);
  for (const { validTime, value } of values) {
    const [from, length] = validTime.split("/");
    const [, days, hours] = /^P(?:(\d+)D)?(?:T(\d+)H)?$/.exec(length ?? "") ?? [];
    const start = Date.parse(from);
    if (at >= start && at < start + (Number(days ?? 0) * 24 + Number(hours ?? 0)) * 3_600_000) return value;
  }
  return null;
}

export function buildForecastDays(periods: NwsPeriod[], hourly: NwsPeriod[], dates: readonly string[], thunder: GridValue[] = []): ForecastDay[] {
  return dates.flatMap((date) => {
    // The overnight period that ends on race morning holds the low.
    const night = periods.find((p) => !p.isDaytime && localDate(p.endTime) === date);
    const day = periods.find((p) => p.isDaytime && localDate(p.startTime) === date);
    if (!night && !day) return [];
    const pops = [night, day].map((p) => p?.probabilityOfPrecipitation?.value).filter((v): v is number => v != null);
    const hours = hourly.filter((p) => localDate(p.startTime) === date);
    const series = RACE_HOURS.map((h) => hours.find((p) => localHour(p.startTime) === h)?.temperature ?? null);
    const thunderAt = RACE_HOURS.map((h) => gridValueAt(thunder, date, h));
    return [
      {
        date,
        low: night?.temperature ?? null,
        high: day?.temperature ?? null,
        pop: pops.length ? Math.max(...pops) : null,
        summary: [night?.shortForecast, day?.shortForecast].filter(Boolean).join(", then "),
        hourly: series.some((v) => v != null) ? series : null,
        thunder: thunderAt.some((v) => v != null) ? thunderAt : null,
      },
    ];
  });
}

/** The NWS forecast for the given race dates; days it doesn't reach yet are left out. Throws when NWS fails. */
export async function getForecastDaysUncached(dates: readonly string[]): Promise<ForecastDay[]> {
  const point = await nws<{ properties: { forecast: string; forecastHourly: string; forecastGridData: string } }>(
    `https://api.weather.gov/points/${LAT},${LON}`,
  );
  const [daily, hourly, grid] = await Promise.all([
    nws<{ properties: { periods: NwsPeriod[] } }>(point.properties.forecast),
    nws<{ properties: { periods: NwsPeriod[] } }>(point.properties.forecastHourly).catch(() => ({
      properties: { periods: [] as NwsPeriod[] },
    })),
    // The chance of thunder is only in the grid data. Without it the storm note shows history alone.
    nws<{ properties: { probabilityOfThunder?: { values: GridValue[] } } }>(point.properties.forecastGridData).catch(() => null),
  ]);
  return buildForecastDays(daily.properties.periods, hourly.properties.periods, dates, grid?.properties.probabilityOfThunder?.values);
}
