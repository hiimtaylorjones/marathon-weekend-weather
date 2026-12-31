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

export function buildForecastDays(periods: NwsPeriod[], hourly: NwsPeriod[], dates: readonly string[]): ForecastDay[] {
  return dates.flatMap((date) => {
    // The overnight period that ends on race morning holds the low.
    const night = periods.find((p) => !p.isDaytime && localDate(p.endTime) === date);
    const day = periods.find((p) => p.isDaytime && localDate(p.startTime) === date);
    if (!night && !day) return [];
    const pops = [night, day].map((p) => p?.probabilityOfPrecipitation?.value).filter((v): v is number => v != null);
    const hours = hourly.filter((p) => localDate(p.startTime) === date);
    const byHour = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((h) => hours.find((p) => localHour(p.startTime) === h));
    const series = byHour.map((p) => p?.temperature ?? null);
    return [
      {
        date,
        low: night?.temperature ?? null,
        high: day?.temperature ?? null,
        pop: pops.length ? Math.max(...pops) : null,
        summary: [night?.shortForecast, day?.shortForecast].filter(Boolean).join(", then "),
        hourly: series.some((v) => v != null) ? series : null,
        hourlySky: byHour.some(Boolean)
          ? byHour.map((p) => (p ? { text: p.shortForecast, pop: p.probabilityOfPrecipitation?.value ?? null } : null))
          : null,
      },
    ];
  });
}

/** The NWS forecast for the given race dates; days it doesn't reach yet are left out. Throws when NWS fails. */
export async function getForecastDaysUncached(dates: readonly string[]): Promise<ForecastDay[]> {
  const point = await nws<{ properties: { forecast: string; forecastHourly: string } }>(
    `https://api.weather.gov/points/${LAT},${LON}`,
  );
  const [daily, hourly] = await Promise.all([
    nws<{ properties: { periods: NwsPeriod[] } }>(point.properties.forecast),
    nws<{ properties: { periods: NwsPeriod[] } }>(point.properties.forecastHourly).catch(() => ({
      properties: { periods: [] as NwsPeriod[] },
    })),
  ]);
  return buildForecastDays(daily.properties.periods, hourly.properties.periods, dates);
}
