/**
 * Save today's scenario odds to data/odds-history.json, so the site can show how they have shifted.
 *
 *     npm run record-odds
 *     npm run record-odds -- --date 2026-12-08 --no-forecast --rebuilt   # fill in a past day
 *
 * The daily GitHub Actions job runs it after rebuilding the historical data. It fetches the National Weather
 * Service forecast for EPCOT; if that fails the day is skipped rather than saved without the forecast, since a
 * missing forecast would look like a shift back to El Niño history.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { TARGET } from "../src/lib/data";
import { buildForecastDays, getForecastDaysUncached } from "../src/lib/forecastFetch";
import { easternDate, snapshotOdds, type OddsSnapshot } from "../src/lib/oddsHistory";

const FILE = resolve(__dirname, "../data/odds-history.json");
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const value = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

async function main() {
  const date = value("--date") ?? easternDate();
  let days: ReturnType<typeof buildForecastDays> = [];
  if (!flag("--no-forecast")) {
    try {
      days = await getForecastDaysUncached(TARGET.dates);
    } catch (err) {
      console.log(`Forecast unavailable (${err instanceof Error ? err.message : err}); not saving today's odds.`);
      return;
    }
  }
  const snap: OddsSnapshot = snapshotOdds(days, date);
  if (flag("--rebuilt")) snap.rebuilt = true;
  const history = JSON.parse(readFileSync(FILE, "utf8")) as OddsSnapshot[];
  const next = [...history.filter((s) => s.date !== date), snap].sort((a, b) => a.date.localeCompare(b.date));
  writeFileSync(FILE, `[\n${next.map((s) => JSON.stringify(s)).join(",\n")}\n]\n`);
  console.log(`Saved odds for ${date}: ${JSON.stringify(snap.odds)} from ${snap.basis === "outlook" ? `${snap.outlook!.product} outlook issued ${snap.outlook!.issued}` : `${snap.basis} (${snap.years.join(", ")})`}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
