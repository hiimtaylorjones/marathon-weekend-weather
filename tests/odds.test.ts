/**
 * Checks for the scenario odds, the look-alike ranking and the odds tracker.
 *
 *     npm test
 *
 * Several tests rebuild figures straight from the raw NOAA files in data/raw, without the site's code, so a slip in
 * the data build or the odds math shows up as a mismatch.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { RACE_WEEKENDS, SCENARIOS, THRESHOLDS } from "../src/lib/data";
import {
  historyWithToday,
  leaderOf,
  LOOKALIKE_COUNT,
  ODDS_HISTORY,
  oddsChanges,
  snapshotOdds,
  type OddsSnapshot,
} from "../src/lib/oddsHistory";
import { isStrong, patternOf, rankLookalikes, summarizeScenarios } from "../src/lib/scenarios";
import type { DailyObs, ForecastDay, ScenarioKey } from "../src/lib/types";

const ROOT = resolve(__dirname, "..");
const read = (p: string) => readFileSync(resolve(ROOT, p), "utf8");

// ---- Independent copies of the raw data -------------------------------------------------------------

/** date -> [low, high, rain] from the raw ACIS file. */
const RAW = new Map(
  read("data/raw/raw_mco_jan1_16_1994_2026.csv")
    .trim()
    .split("\n")
    .map((line) => line.split(","))
    .map(([date, lo, hi, p]) => [date, { low: Number(lo), high: Number(hi), rain: p === "T" || p === "M" ? 0 : Number(p) }]),
);

/** DJF Oceanic Niño Index by year, from the raw CPC file. */
const DJF = new Map(
  read("data/raw/oni.ascii.txt")
    .split("\n")
    .map((l) => l.trim().split(/\s+/))
    .filter((c) => c[0] === "DJF")
    .map((c) => [Number(c[1]), Number(c[3])]),
);

const CALENDAR = JSON.parse(read("scripts/race_calendar.json")) as Record<string, { marathon?: string; no_race?: boolean }>;

function rawWindow(marathon: string) {
  const sun = Date.parse(`${marathon}T12:00:00Z`);
  return [3, 2, 1, 0].map((k) => RAW.get(new Date(sun - k * 86_400_000).toISOString().slice(0, 10))!);
}

/** The same rules as the site, written out again by hand. */
function rawPattern(days: { low: number; rain: number }[]): ScenarioKey {
  const wet = days.some((d) => d.rain >= 0.1);
  const cold = days.some((d) => d.low <= 45);
  return wet && cold ? "front" : wet ? "rain" : cold ? "cold" : "dry";
}

/** Fixed expected values below are for race years through 2026, so they keep passing once 2027 is added. */
const THROUGH_2026 = RACE_WEEKENDS.filter((w) => w.y <= 2026);

const SUM_TOLERANCE = 0.02; // shares are rounded to 2 places
const sum = (o: Record<ScenarioKey, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const day = (low: number, high: number | null, rain: number | "T"): DailyObs => [low, high, rain];
const fc = (date: string, low: number | null, high: number | null, pop: number | null): ForecastDay => ({
  date,
  low,
  high,
  pop,
  summary: "",
  hourly: null,
});

// ---- Data the odds are built on ------------------------------------------------------------------------

describe("race weekend data", () => {
  it("has every race year in the calendar, Thursday to marathon Sunday", () => {
    const years = Object.entries(CALENDAR)
      // A year shows up only once all four of its days have readings (future dates come back as "M").
      .filter(([, v]) => v.marathon && !v.no_race && rawWindow(v.marathon).every((d) => d && Number.isFinite(d.low)))
      .map(([y]) => Number(y))
      .sort();
    assert.deepEqual(
      RACE_WEEKENDS.map((w) => w.y),
      years,
    );
    for (const w of RACE_WEEKENDS) {
      assert.equal(w.dates[3], CALENDAR[w.y].marathon, `${w.y} ends on marathon day`);
      assert.equal(new Date(`${w.dates[0]}T12:00:00Z`).getUTCDay(), 4, `${w.y} starts on a Thursday`);
    }
  });

  it("matches the raw NOAA lows, highs and rain for every race day", () => {
    for (const w of RACE_WEEKENDS) {
      rawWindow(w.dates[3]).forEach((raw, i) => {
        assert.equal(w.d[i][0], raw.low, `${w.dates[i]} low`);
        assert.equal(w.d[i][1], raw.high, `${w.dates[i]} high`);
        const rain = w.d[i][2] === "T" ? 0 : w.d[i][2];
        assert.equal(rain, raw.rain, `${w.dates[i]} rain`);
      });
    }
  });

  it("uses the December-February El Niño reading of each race winter", () => {
    for (const w of RACE_WEEKENDS) assert.equal(w.oni, DJF.get(w.y), `${w.y} ONI`);
  });

  it("finds the four Strong El Niño race years", () => {
    assert.deepEqual(
      THROUGH_2026.filter((w) => isStrong(w.oni)).map((w) => w.y),
      [1998, 2010, 2016, 2024],
    );
  });
});

// ---- Sorting a weekend into a scenario -------------------------------------------------------------

describe("patternOf", () => {
  const dry = day(55, 75, 0);
  it("calls 0.10 inch wet and 0.09 inch dry", () => {
    assert.equal(patternOf([dry, dry, dry, day(55, 75, THRESHOLDS.wetInches)]), "rain");
    assert.equal(patternOf([dry, dry, dry, day(55, 75, 0.09)]), "dry");
  });
  it("treats a trace of rain as dry", () => {
    assert.equal(patternOf([dry, dry, dry, day(55, 75, "T")]), "dry");
  });
  it("calls a 45°F low cold and 46°F not", () => {
    assert.equal(patternOf([dry, dry, dry, day(THRESHOLDS.coldLowF, 65, 0)]), "cold");
    assert.equal(patternOf([dry, dry, dry, day(46, 65, 0)]), "dry");
  });
  it("calls rain plus a cold morning a front, in either order", () => {
    assert.equal(patternOf([day(60, 75, 0.5), dry, day(40, 60, 0), dry]), "front");
    assert.equal(patternOf([day(40, 60, 0), dry, dry, day(60, 75, 0.5)]), "front");
  });
  it("agrees with a hand-written copy of the rules for every race year", () => {
    for (const w of RACE_WEEKENDS) assert.equal(patternOf(w.d), rawPattern(rawWindow(w.dates[3])), String(w.y));
  });
  it("gives the known patterns for the Strong El Niño years", () => {
    const got = Object.fromEntries(THROUGH_2026.filter((w) => isStrong(w.oni)).map((w) => [w.y, patternOf(w.d)]));
    assert.deepEqual(got, { 1998: "rain", 2010: "cold", 2016: "rain", 2024: "rain" });
  });
});

// ---- The scenario cards ----------------------------------------------------------------------------

describe("scenario cards", () => {
  const sums = summarizeScenarios(RACE_WEEKENDS);
  it("puts every race weekend in exactly one scenario", () => {
    assert.equal(
      sums.reduce((n, s) => n + s.years.length, 0),
      RACE_WEEKENDS.length,
    );
    assert.ok(Math.abs(sums.reduce((n, s) => n + s.share, 0) - 1) < 1e-9);
  });
  it("matches counts rebuilt from the raw data", () => {
    const counts: Record<string, number> = {};
    for (const w of RACE_WEEKENDS) {
      const k = rawPattern(rawWindow(w.dates[3]));
      counts[k] = (counts[k] ?? 0) + 1;
    }
    for (const s of sums) assert.equal(s.years.length, counts[s.key] ?? 0, s.key);
  });
});

// ---- Today's odds ------------------------------------------------------------------------------------

describe("snapshotOdds before the forecast reaches race week", () => {
  const snap = snapshotOdds([], "2026-12-20", THROUGH_2026);
  it("uses the Strong El Niño race years", () => {
    assert.equal(snap.basis, "elnino");
    assert.equal(snap.forecastDays, 0);
    assert.deepEqual(snap.years, [1998, 2010, 2016, 2024]);
  });
  it("gives 75% rainy front and 25% cold and dry", () => {
    assert.deepEqual(snap.odds, { rain: 0.75, front: 0, cold: 0.25, dry: 0 });
  });
  it("matches the 'Strong El Niño race years: n of 4' line on each card", () => {
    const sums = summarizeScenarios(THROUGH_2026);
    const strongTotal = THROUGH_2026.filter((w) => isStrong(w.oni)).length;
    for (const s of sums) assert.equal(snap.odds[s.key], Math.round((s.strongYears.length / strongTotal) * 100) / 100, s.key);
  });
  it("ignores forecast days outside race week", () => {
    const other = snapshotOdds([fc("2027-01-06", 40, 60, 90), fc("2027-01-11", 40, 60, 90)], "2027-01-03");
    assert.equal(other.basis, "elnino");
  });
  it("treats a forecast day with only a rain chance as not yet covered", () => {
    assert.equal(snapshotOdds([fc("2027-01-07", null, null, 80)], "2026-12-31").basis, "elnino");
  });
});

describe("snapshotOdds once the forecast reaches race week", () => {
  it("counts the race days the forecast covers", () => {
    const s = snapshotOdds([fc("2027-01-07", 58, 74, 60), fc("2027-01-08", 50, 68, 20)], "2027-01-01");
    assert.equal(s.basis, "forecast");
    assert.equal(s.forecastDays, 2);
  });
  it("takes the top look-alike years and their patterns", () => {
    const forecast = [fc("2027-01-07", 58, 74, 60), fc("2027-01-08", 50, 68, 20)];
    const s = snapshotOdds(forecast, "2027-01-01");
    assert.equal(s.years.length, LOOKALIKE_COUNT);
    const picked = RACE_WEEKENDS.filter((w) => s.years.includes(w.y));
    for (const sc of SCENARIOS) {
      const expected = Math.round((picked.filter((w) => patternOf(w.d) === sc.key).length / picked.length) * 100) / 100;
      assert.equal(s.odds[sc.key], expected, sc.key);
    }
    assert.ok(Math.abs(sum(s.odds) - 1) <= SUM_TOLERANCE);
  });
  it("ranks a past year first when the forecast copies it exactly", () => {
    for (const w of [RACE_WEEKENDS[0], RACE_WEEKENDS.find((x) => x.y === 2010)!, RACE_WEEKENDS.at(-1)!]) {
      const copy = w.d.map((d, i) =>
        fc(["2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"][i], d[0], d[1], (d[2] === "T" ? 0 : d[2]) >= 0.1 ? 80 : 0),
      );
      const s = snapshotOdds(copy, "2027-01-03");
      assert.equal(s.years[0], w.y, `${w.y} ranks first for its own weather`);
    }
  });
});

describe("rankLookalikes", () => {
  it("ranks by El Niño strength when there is no forecast", () => {
    const m = rankLookalikes(THROUGH_2026, [], 2.5);
    assert.equal(m[0].weekend.y, 2016);
    for (let i = 1; i < m.length; i++) assert.ok(m[i - 1].score <= m[i].score);
  });
  it("scores an exact copy at 0", () => {
    const w = RACE_WEEKENDS.find((x) => x.y === 2016)!;
    const input = w.d.map((d) => ({ low: d[0], high: d[1], wet: (d[2] === "T" ? 0 : d[2]) >= 0.1 }));
    const m = rankLookalikes(RACE_WEEKENDS, input, 2.5);
    assert.equal(m[0].weekend.y, 2016);
    assert.equal(m[0].score, 0);
  });
});

// ---- The saved history and the change log --------------------------------------------------------------

const base = (date: string, odds: Record<ScenarioKey, number>, extra: Partial<OddsSnapshot> = {}): OddsSnapshot => ({
  date,
  basis: "elnino",
  forecastDays: 0,
  odds,
  years: [1998, 2010, 2016, 2024],
  oni: { season: "SON", year: 2026, value: 2.73 },
  ...extra,
});
const EL = { rain: 0.75, front: 0, cold: 0.25, dry: 0 };

describe("saved odds history", () => {
  it("has one entry per day, in order", () => {
    const dates = ODDS_HISTORY.map((s) => s.date);
    assert.deepEqual(dates, [...new Set(dates)].sort());
  });
  it("adds up to 100% every day", () => {
    for (const s of ODDS_HISTORY) assert.ok(Math.abs(sum(s.odds) - 1) <= SUM_TOLERANCE, s.date);
  });
  it("matches a fresh calculation for rebuilt days", () => {
    for (const s of ODDS_HISTORY.filter((x) => x.rebuilt)) {
      const fresh = snapshotOdds([], s.date, THROUGH_2026);
      assert.deepEqual(s.odds, fresh.odds, s.date);
      assert.deepEqual(s.years, fresh.years, s.date);
    }
  });
});

describe("historyWithToday", () => {
  it("replaces a saved entry for the same day with today's reading", () => {
    const today = snapshotOdds([], ODDS_HISTORY.at(-1)!.date);
    const h = historyWithToday(today);
    assert.equal(h.length, ODDS_HISTORY.length);
    assert.equal(h.at(-1), today);
  });
  it("adds a new day at the end", () => {
    const h = historyWithToday(snapshotOdds([], "2099-01-01"));
    assert.equal(h.length, ODDS_HISTORY.length + 1);
    assert.equal(h.at(-1)!.date, "2099-01-01");
  });
});

describe("oddsChanges", () => {
  it("logs only the start when nothing changes", () => {
    const c = oddsChanges([base("2026-12-08", EL), base("2026-12-09", EL), base("2026-12-10", EL)]);
    assert.equal(c.length, 1);
    assert.match(c[0].text, /75% rainy front, 25% cold and dry/);
  });
  it("notes when the forecast reaches race week, and the new odds", () => {
    const c = oddsChanges([
      base("2026-12-30", EL),
      base("2026-12-31", { rain: 0.5, front: 0.5, cold: 0, dry: 0 }, { basis: "forecast", forecastDays: 1, years: [1, 2, 3, 4, 5, 6] }),
    ]);
    assert.equal(c[1].date, "2026-12-31");
    assert.match(c[1].text, /forecast reached race week/);
    assert.match(c[1].text, /Odds now: 50% rainy front, 50% front, then cold/);
  });
  it("names a new most-likely scenario", () => {
    const c = oddsChanges([base("2027-01-01", EL), base("2027-01-02", { rain: 0.17, front: 0, cold: 0.83, dry: 0 })]);
    assert.match(c[1].text, /Most likely changed from mild, with a rainy front to cold and dry/);
  });
  it("doesn't name a winner on a tie", () => {
    const c = oddsChanges([base("2027-01-01", EL), base("2027-01-02", { rain: 0.33, front: 0.33, cold: 0.33, dry: 0 })]);
    assert.doesNotMatch(c[1].text, /Most likely changed/);
  });
  it("notes a new El Niño reading", () => {
    const c = oddsChanges([base("2027-01-01", EL), base("2027-01-02", EL, { oni: { season: "OND", year: 2026, value: 2.9 } })]);
    assert.match(c[1].text, /New El Niño reading: \+2\.9 \(was \+2\.7\)/);
  });
});

describe("leaderOf", () => {
  it("picks the highest odds", () => {
    assert.equal(leaderOf(base("x", { rain: 0.2, front: 0.1, cold: 0.6, dry: 0.1 })), "cold");
  });
});
