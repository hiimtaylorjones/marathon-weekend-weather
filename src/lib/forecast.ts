import { cacheLife, cacheTag } from "next/cache";
import { TARGET } from "./data";
import type { Forecast, ForecastDay } from "./types";

/** EPCOT, near the race starts. */
const LAT = 28.3747;
const LON = -81.5494;
/** National Weather Service asks API clients to identify themselves. */
const USER_AGENT = "marathon-weekend-weather (github.com, race-week dashboard)";
export const FORECAST_TAG = "forecast";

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
    const byHour = (h: number) => hours.find((p) => localHour(p.startTime) === h)?.temperature ?? null;
    const series = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(byHour);
    return [
      {
        date,
        low: night?.temperature ?? null,
        high: day?.temperature ?? null,
        pop: pops.length ? Math.max(...pops) : null,
        summary: [night?.shortForecast, day?.shortForecast].filter(Boolean).join(", then "),
        hourly: series.some((v) => v != null) ? series : null,
      },
    ];
  });
}

/** Cached for 12 hours; the daily cron at /api/cron/refresh also marks it stale. */
export async function getRaceForecast(): Promise<Forecast> {
  "use cache";
  cacheTag(FORECAST_TAG);
  const fetchedAt = new Date().toISOString();
  try {
    const point = await nws<{ properties: { forecast: string; forecastHourly: string } }>(
      `https://api.weather.gov/points/${LAT},${LON}`,
    );
    const [daily, hourly] = await Promise.all([
      nws<{ properties: { periods: NwsPeriod[] } }>(point.properties.forecast),
      nws<{ properties: { periods: NwsPeriod[] } }>(point.properties.forecastHourly).catch(() => ({
        properties: { periods: [] as NwsPeriod[] },
      })),
    ]);
    const days = buildForecastDays(daily.properties.periods, hourly.properties.periods, TARGET.dates);
    cacheLife({ stale: 3600, revalidate: 43200, expire: 172800 });
    if (!days.length) {
      return {
        status: "out-of-range",
        fetchedAt,
        days,
        message:
          "The National Weather Service 7-day forecast doesn't reach race week yet. Thursday's 5K enters range around December 31, and the marathon around January 3.",
      };
    }
    return { status: "ok", fetchedAt, days };
  } catch (err) {
    // Try again soon rather than keeping a failed fetch for 6 hours.
    cacheLife({ stale: 60, revalidate: 900, expire: 172800 });
    return {
      status: "error",
      fetchedAt,
      days: [],
      message: err instanceof Error ? err.message : "Forecast unavailable",
    };
  }
}
