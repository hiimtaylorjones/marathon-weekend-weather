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
import { CLIMATE, RACE_WEEKENDS, SCENARIOS, THRESHOLDS } from "../src/lib/data";
import {
  OUTLOOK_ARCHIVE,
  OUTLOOKS,
  outlookFor,
  outlookOdds,
  outlookSkill,
  PRODUCT_ORDER,
  TERCILES,
  thirdChances,
  weekendThirds,
  type Outlook,
} from "../src/lib/outlooks";
import {
  currentOdds,
  historyWithToday,
  likelyFromOdds,
  leaderOf,
  LOOKALIKE_COUNT,
  ODDS_HISTORY,
  oddsChanges,
  oddsSummary,
  snapshotOdds,
  type OddsSnapshot,
} from "../src/lib/oddsHistory";
import { elNinoLabel, isStrong, patternOf, rankLookalikes, summarizeScenarios, typicalInput } from "../src/lib/scenarios";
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

  it("finds the four strong El Niño race years", () => {
    assert.deepEqual(
      THROUGH_2026.filter((w) => isStrong(w.oni)).map((w) => w.y),
      [1998, 2010, 2016, 2024],
    );
  });

  it("labels every race winter as no, regular or strong El Niño", () => {
    const yearsWith = (label: string) => THROUGH_2026.filter((w) => elNinoLabel(w.oni) === label).map((w) => w.y);
    assert.deepEqual(yearsWith("Strong El Niño"), [1998, 2010, 2016, 2024]);
    assert.deepEqual(yearsWith("El Niño"), [1995, 2003, 2005, 2007, 2015, 2019, 2020]);
    assert.equal(yearsWith("No El Niño").length, THROUGH_2026.length - 11);
    assert.equal(elNinoLabel(0.5), "El Niño");
    assert.equal(elNinoLabel(0.49), "No El Niño");
    assert.equal(elNinoLabel(1.4), "Strong El Niño");
    assert.equal(elNinoLabel(1.39), "El Niño");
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
  it("gives the known patterns for the strong El Niño years", () => {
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

// ---- NOAA outlooks ---------------------------------------------------------------------------------------

const EVEN: Pick<Outlook, "temp" | "prcp"> = { temp: { cat: "EC", prob: 33 }, prcp: { cat: "EC", prob: 33 } };
const lean = (temp: Outlook["temp"], prcp: Outlook["prcp"]): Pick<Outlook, "temp" | "prcp"> => ({ temp, prcp });
const ol = (product: Outlook["product"], issued: string, prcpProb = 50): Outlook => ({
  product,
  issued,
  valid: "",
  temp: { cat: "EC", prob: 33 },
  prcp: { cat: "Above", prob: prcpProb },
});

describe("scenario buttons in the look-alike finder", () => {
  for (const sum of summarizeScenarios(RACE_WEEKENDS)) {
    const input = typicalInput(sum.typical);
    it(`${sum.key}: fills in a weekend that is itself a ${sum.key} weekend`, () => {
      assert.equal(patternOf(input.map((d): DailyObs => [d.low!, d.high, d.wet ? 0.5 : 0])), sum.key);
    });
    it(`${sum.key}: the closest match had that pattern`, () => {
      assert.equal(patternOf(rankLookalikes(RACE_WEEKENDS, input, 2.5)[0].weekend.d), sum.key);
    });
  }
});

describe("thirdChances", () => {
  for (const c of [
    { cat: "EC", prob: 33 },
    { cat: "Above", prob: 40 },
    { cat: "Above", prob: 70 },
    { cat: "Below", prob: 90 },
    { cat: "Normal", prob: 40 },
  ] as Outlook["temp"][]) {
    it(`adds up to 100% for ${c.cat} ${c.prob}%`, () => {
      const t = thirdChances(c);
      assert.ok(Math.abs(t.Above + t.Normal + t.Below - 1) < 1e-9);
      for (const v of Object.values(t)) assert.ok(v > 0);
      if (c.cat !== "EC") assert.equal(t[c.cat as "Above" | "Normal" | "Below"], c.prob / 100);
    });
  }
  it("keeps near normal at a third when one side is favored, as NOAA does", () => {
    assert.ok(Math.abs(thirdChances({ cat: "Above", prob: 50 }).Normal - 1 / 3) < 1e-9);
  });
});

describe("terciles", () => {
  it("split the 1991-2020 Jan 7-10 temperatures into thirds", () => {
    const temps = CLIMATE.filter((c) => c.y >= 1991 && c.y <= 2020).map(
      (c) => c.d.reduce((a, x) => a + (x[0] + (x[1] ?? x[0])) / 2, 0) / 4,
    );
    const below = temps.filter((t) => t < TERCILES.temp[0]).length;
    const above = temps.filter((t) => t >= TERCILES.temp[1]).length;
    assert.equal(temps.length, 30);
    assert.equal(below, 10);
    assert.equal(above, 10);
  });
  it("count a dry weekend as below normal rain", () => {
    const dryYear = RACE_WEEKENDS.find((w) => w.d.every((d) => d[2] === 0))!;
    assert.equal(weekendThirds(dryYear).prcp, "Below");
  });
});

describe("outlookOdds", () => {
  it("with no lean equals the plain share of all race weekends (the card numbers)", () => {
    const even = outlookOdds(EVEN);
    for (const s of summarizeScenarios(RACE_WEEKENDS)) assert.equal(even[s.key], Math.round(s.share * 100) / 100, s.key);
  });
  it("adds up to 100%", () => {
    for (const o of [EVEN, lean({ cat: "Above", prob: 70 }, { cat: "Below", prob: 60 }), lean({ cat: "Normal", prob: 40 }, { cat: "Above", prob: 80 })])
      assert.ok(Math.abs(sum(outlookOdds(o)) - 1) <= SUM_TOLERANCE);
  });
  it("raises the wet scenarios when the outlook leans wet", () => {
    const even = outlookOdds(EVEN);
    const wet = outlookOdds(lean({ cat: "EC", prob: 33 }, { cat: "Above", prob: 70 }));
    assert.ok(wet.rain + wet.front > even.rain + even.front);
    assert.ok(wet.dry + wet.cold < even.dry + even.cold);
  });
  it("raises the cold scenarios when the outlook leans cold", () => {
    const even = outlookOdds(EVEN);
    const cold = outlookOdds(lean({ cat: "Below", prob: 70 }, { cat: "EC", prob: 33 }));
    assert.ok(cold.cold + cold.front > even.cold + even.front);
  });
  it("matches a hand calculation for a 70% wet lean", () => {
    // Weights: rain third Above 0.70, Normal 0.267, Below 0.033 (times 3); temperature even.
    const w = { Above: 0.7 * 3, Normal: (1 - 0.7 - 0.033) * 3, Below: 0.033 * 3 };
    let total = 0;
    const by: Record<string, number> = {};
    for (const y of RACE_WEEKENDS) {
      const k = weekendThirds(y).prcp;
      total += w[k];
      by[patternOf(y.d)] = (by[patternOf(y.d)] ?? 0) + w[k];
    }
    const got = outlookOdds(lean({ cat: "EC", prob: 33 }, { cat: "Above", prob: 70 }));
    for (const k of ["rain", "front", "cold", "dry"] as ScenarioKey[]) assert.equal(got[k], Math.round(((by[k] ?? 0) / total) * 100) / 100, k);
  });
});

describe("outlookFor", () => {
  const list = [ol("seasonal", "2026-11-19"), ol("monthly", "2026-12-17"), ol("week34", "2026-12-18"), ol("8-14", "2026-12-27"), ol("8-14", "2026-12-28")];
  it("uses nothing before the first outlook", () => assert.equal(outlookFor("2026-11-19", list), null));
  it("waits a day for each new outlook", () => assert.equal(outlookFor("2026-12-17", list)!.product, "seasonal"));
  it("prefers the more detailed outlook", () => {
    assert.equal(outlookFor("2026-12-18", list)!.product, "monthly");
    assert.equal(outlookFor("2026-12-19", list)!.product, "week34");
  });
  it("takes the newest of the most detailed kind", () => assert.equal(outlookFor("2026-12-29", list)!.issued, "2026-12-28"));
});

describe("saved outlooks", () => {
  it("cover race week and have valid categories", () => {
    for (const o of OUTLOOKS) {
      assert.ok(PRODUCT_ORDER.includes(o.product));
      for (const c of [o.temp, o.prcp]) {
        assert.ok(["Above", "Normal", "Below", "EC"].includes(c.cat));
        assert.ok(c.prob >= 33 && c.prob <= 100);
      }
    }
  });
});

describe("outlookSkill", () => {
  const skill = outlookSkill();
  it("scores every kind of outlook in the archive", () => {
    assert.deepEqual(
      skill.map((k) => k.product),
      PRODUCT_ORDER.filter((p) => OUTLOOK_ARCHIVE.some((a) => a.product === p)),
    );
  });
  it("finds the 8-14 and 6-10 day outlooks helpful in past race weeks", () => {
    for (const p of ["8-14", "6-10"]) {
      const k = skill.find((x) => x.product === p)!;
      assert.ok(k.with > k.without + 0.05, `${p}: ${k.without} -> ${k.with}`);
      assert.ok(k.helped > k.hurt);
    }
  });
});

// ---- Today's odds ------------------------------------------------------------------------------------

describe("snapshotOdds with no outlook and no forecast", () => {
  const snap = snapshotOdds([], "2026-12-20", THROUGH_2026, []);
  it("uses the strong El Niño race years", () => {
    assert.equal(snap.basis, "elnino");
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
});

describe("snapshotOdds with outlooks", () => {
  const list = [ol("seasonal", "2026-11-19", 70), ol("week34", "2026-12-18", 50)];
  it("uses the latest outlook", () => {
    const s = snapshotOdds([], "2026-12-20", RACE_WEEKENDS, list);
    assert.equal(s.basis, "outlook");
    assert.equal(s.outlook!.product, "week34");
    assert.deepEqual(s.odds, outlookOdds(list[1]));
  });
  it("keeps the outlook while the forecast covers only some race days", () => {
    const s = snapshotOdds([fc("2027-01-07", 58, 74, 60)], "2026-12-31", RACE_WEEKENDS, list);
    assert.equal(s.basis, "outlook");
    assert.equal(s.forecastDays, 1);
  });
  it("ignores forecast days outside race week", () => {
    assert.equal(snapshotOdds([fc("2027-01-06", 40, 60, 90), fc("2027-01-11", 40, 60, 90)], "2027-01-03", RACE_WEEKENDS, list).forecastDays, 0);
  });
});

const FULL = (lows: number[], pops: number[]) =>
  ["2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"].map((d, i) => fc(d, lows[i], lows[i] + 16, pops[i]));

describe("snapshotOdds once the forecast covers race week", () => {
  it("switches to the forecast", () => {
    const s = snapshotOdds(FULL([58, 50, 44, 42], [60, 20, 10, 10]), "2027-01-03");
    assert.equal(s.basis, "forecast");
    assert.equal(s.forecastDays, 4);
  });
  it("takes the top look-alike years and their patterns", () => {
    const s = snapshotOdds(FULL([58, 50, 44, 42], [60, 20, 10, 10]), "2027-01-03");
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
      assert.equal(snapshotOdds(copy, "2027-01-03").years[0], w.y, `${w.y} ranks first for its own weather`);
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
      assert.equal(s.basis, fresh.basis, s.date);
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
    assert.match(c[0].text, /75% rainy front; 25% cold and dry/);
  });
  it("notes when the forecast reaches race week, and the new odds", () => {
    const c = oddsChanges([
      base("2026-12-30", EL),
      base("2026-12-31", { rain: 0.5, front: 0.5, cold: 0, dry: 0 }, { basis: "forecast", forecastDays: 4, years: [1, 2, 3, 4, 5, 6] }),
    ]);
    assert.equal(c[1].date, "2026-12-31");
    assert.match(c[1].text, /forecast now covers all four race days/);
    assert.match(c[1].text, /Odds now: 50% rainy front; 50% rain and cold/);
  });
  it("names a new outlook and what it says", () => {
    const o1 = { ...ol("monthly", "2026-12-17", 70) };
    const o2 = { ...ol("week34", "2026-12-18", 50) };
    const c = oddsChanges([
      base("2026-12-18", EL, { basis: "outlook", years: [], outlook: o1 }),
      base("2026-12-19", { rain: 0.27, front: 0.29, cold: 0.27, dry: 0.17 }, { basis: "outlook", years: [], outlook: o2 }),
    ]);
    assert.match(c[0].text, /January outlook \(issued Dec 17\) says a wetter than normal stretch is 70% likely/);
    assert.match(c[1].text, /New outlook\. NOAA's 3-to-4-week outlook \(issued Dec 18\) says a wetter than normal stretch is 50% likely, and doesn't favor warm or cold/);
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
    assert.match(c[1].text, /New El Niño reading: the central Pacific is running 5\.2°F warmer than normal \(was 4\.9°F\)\./);
  });
});

describe("oddsSummary", () => {
  const front = (x: number) => ({ rain: 0.2, front: x, cold: 0.1, dry: 0.1 });
  it("says when the leading scenario became more likely", () => {
    assert.equal(
      oddsSummary([base("2026-12-20", front(0.3)), base("2026-12-27", front(0.45))]),
      "The current odds are predicting a rainy front and a cold snap. That has become more likely over the past week, up from 30% to 45%.",
    );
  });
  it("says when it became less likely", () => {
    assert.match(oddsSummary([base("2026-12-20", front(0.4)), base("2026-12-27", front(0.29))]), /less likely over the past week, down from 40% to 29%\.$/);
  });
  it("calls a move of a point or two steady", () => {
    assert.match(oddsSummary([base("2026-12-20", front(0.31)), base("2026-12-27", front(0.29))]), /held steady over the past week, at 29%\.$/);
  });
  it("uses the last reading before a missing day", () => {
    const h = [base("2026-12-18", front(0.4)), base("2026-12-21", front(0.29)), base("2026-12-27", front(0.29))];
    assert.match(oddsSummary(h), /down from 40% to 29%/);
  });
  it("leaves the trend out with less than a week of readings", () => {
    assert.equal(oddsSummary([base("2026-12-27", front(0.4))]), "The current odds are predicting a rainy front and a cold snap.");
  });
  it("names every scenario on a tie", () => {
    assert.equal(
      oddsSummary([base("2026-12-27", { rain: 0.33, front: 0, cold: 0.33, dry: 0.17 })]),
      "The current odds are split evenly between mild weather with a rainy front and cold, dry weather, at 33% each.",
    );
  });
});

describe("leaderOf", () => {
  it("picks the highest odds", () => {
    assert.equal(leaderOf(base("x", { rain: 0.2, front: 0.1, cold: 0.6, dry: 0.1 })), "cold");
  });
});

// ---- One set of odds across the site --------------------------------------------------------------------

describe("currentOdds", () => {
  const at = "2026-12-20T15:00:00.000Z";
  it("uses the outlooks when the forecast failed, so the cards never go blank", () => {
    const s = currentOdds({ status: "error", fetchedAt: at, days: [] });
    assert.deepEqual(s, snapshotOdds([], "2026-12-20"));
  });
  it("dates the odds in Orlando time", () => {
    // 3 AM UTC on Dec 21 is still Dec 20 in Orlando.
    assert.equal(currentOdds({ status: "out-of-range", fetchedAt: "2026-12-21T03:00:00.000Z", days: [] }).date, "2026-12-20");
  });
  it("switches to the forecast once it covers race week", () => {
    const s = currentOdds({ status: "ok", fetchedAt: "2027-01-03T15:00:00.000Z", days: FULL([58, 50, 44, 42], [60, 20, 10, 10]) });
    assert.equal(s.basis, "forecast");
  });
});

describe("likelyFromOdds", () => {
  it("picks the scenario with the best odds, the same one the headline names", () => {
    const s = snapshotOdds([], "2026-12-20");
    assert.equal(likelyFromOdds(s).key, leaderOf(s));
    assert.match(likelyFromOdds(s).reason, /% chance, based on/);
  });
});
