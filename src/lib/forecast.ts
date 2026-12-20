import { cacheLife, cacheTag } from "next/cache";
import { TARGET } from "./data";
import { getForecastDaysUncached } from "./forecastFetch";
import type { Forecast } from "./types";

export { buildForecastDays } from "./forecastFetch";
export const FORECAST_TAG = "forecast";

/** Cached for 12 hours; the daily cron at /api/cron/refresh also marks it stale. */
export async function getRaceForecast(): Promise<Forecast> {
  "use cache";
  cacheTag(FORECAST_TAG);
  const fetchedAt = new Date().toISOString();
  try {
    const days = await getForecastDaysUncached(TARGET.dates);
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
