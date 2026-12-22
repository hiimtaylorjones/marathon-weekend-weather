import archiveFile from "../../data/outlook-archive.json";
import outlookFile from "../../data/outlooks.json";
import { CLIMATE, RACE_WEEKENDS, SCENARIOS } from "./data";
import { patternOf, rainInches } from "./scenarios";
import type { DailyObs, RaceWeekend, ScenarioKey } from "./types";

/**
 * NOAA Climate Prediction Center outlooks for race week, read at Orlando by scripts/outlooks.py.
 *
 * Each outlook gives the chance that the period ends up warmer (or wetter) than normal, near normal, or colder
 * (drier) than normal, where "normal" splits 1991-2020 into thirds. To turn that into scenario odds, every past
 * race weekend is sorted into those same thirds and counts more when it falls in a third the outlook favors.
 */
export type OutlookProduct = "seasonal" | "monthly" | "week34" | "8-14" | "6-10";
export type Category = "Above" | "Normal" | "Below" | "EC";

export interface Chance {
  cat: Category;
  /** Chance of `cat`, in percent. 33 for equal chances. */
  prob: number;
}

export interface Outlook {
  product: OutlookProduct;
  /** Date NOAA issued it, YYYY-MM-DD. */
  issued: string;
  /** The period it covers, as NOAA labels it. */
  valid: string;
  temp: Chance;
  prcp: Chance;
}

export const OUTLOOKS = (outlookFile as unknown as { outlooks: Outlook[] }).outlooks;

/** From the broadest outlook to the most detailed. A more detailed one replaces a broader one once issued. */
export const PRODUCT_ORDER: OutlookProduct[] = ["seasonal", "monthly", "week34", "8-14", "6-10"];

export const PRODUCT_INFO: Record<OutlookProduct, { name: string; when: string }> = {
  seasonal: { name: "3-month winter outlook", when: "third Thursday of each month" },
  monthly: { name: "January outlook", when: "mid-December, updated Dec 31" },
  week34: { name: "3-to-4-week outlook", when: "Fridays, about 3 weeks ahead" },
  "8-14": { name: "8-14 day outlook", when: "daily, from about Dec 27" },
  "6-10": { name: "6-10 day outlook", when: "daily, from about Jan 1" },
};

/** The most detailed outlook issued before `date` (NOAA posts in the afternoon; the site reads them the next morning). */
export function outlookFor(date: string, outlooks: Outlook[] = OUTLOOKS): Outlook | null {
  const ready = outlooks.filter((o) => o.issued < date);
  if (!ready.length) return null;
  return ready.reduce((best, o) => {
    const rank = PRODUCT_ORDER.indexOf(o.product) - PRODUCT_ORDER.indexOf(best.product);
    return rank > 0 || (rank === 0 && o.issued > best.issued) ? o : best;
  });
}

// ---- Thirds of the 1991-2020 normal for Jan 7-10 ----

const avgTemp = (d: readonly DailyObs[]) => d.reduce((s, x) => s + (x[0] + (x[1] ?? x[0])) / 2, 0) / d.length;
const totalRain = (d: readonly DailyObs[]) => d.reduce((s, x) => s + rainInches(x[2]), 0);

function thirds(values: number[]): [number, number] {
  const v = [...values].sort((a, b) => a - b);
  return [v[Math.floor(v.length / 3)], v[Math.floor((2 * v.length) / 3)]];
}

const NORMAL_YEARS = CLIMATE.filter((c) => c.y >= 1991 && c.y <= 2020);
/** Average temperature (°F) and total rain (inches) cut points for the bottom, middle and top thirds. */
export const TERCILES = {
  temp: thirds(NORMAL_YEARS.map((c) => avgTemp(c.d))),
  prcp: thirds(NORMAL_YEARS.map((c) => totalRain(c.d))),
};

const third = (v: number, [lo, hi]: [number, number]): Exclude<Category, "EC"> =>
  v < lo ? "Below" : v >= hi ? "Above" : "Normal";

export function weekendThirds(w: RaceWeekend): { temp: Exclude<Category, "EC">; prcp: Exclude<Category, "EC"> } {
  return { temp: third(avgTemp(w.d), TERCILES.temp), prcp: third(totalRain(w.d), TERCILES.prcp) };
}

/**
 * Chances of each third from one outlook value. NOAA shows only the favored third: near normal keeps about a
 * third and the far side gets the rest (at least 3.3%); a favored near-normal splits the rest evenly.
 */
export function thirdChances(c: Chance): Record<Exclude<Category, "EC">, number> {
  const p = c.prob / 100;
  if (c.cat === "EC") return { Above: 1 / 3, Normal: 1 / 3, Below: 1 / 3 };
  if (c.cat === "Normal") return { Normal: p, Above: (1 - p) / 2, Below: (1 - p) / 2 };
  const far = Math.max(0.033, 1 - p - 1 / 3);
  const near = 1 - p - far;
  return c.cat === "Above" ? { Above: p, Normal: near, Below: far } : { Below: p, Normal: near, Above: far };
}

/** How much each past race weekend counts under an outlook: 1 is a normal share. */
export function outlookWeights(o: Pick<Outlook, "temp" | "prcp">, weekends = RACE_WEEKENDS): Map<number, number> {
  const t = thirdChances(o.temp);
  const p = thirdChances(o.prcp);
  return new Map(
    weekends.map((w) => {
      const k = weekendThirds(w);
      return [w.y, t[k.temp] * 3 * p[k.prcp] * 3];
    }),
  );
}

/** Scenario odds from an outlook: the weighted share of past race weekends with each pattern. */
export function outlookOdds(o: Pick<Outlook, "temp" | "prcp">, weekends = RACE_WEEKENDS): Record<ScenarioKey, number> {
  const weights = outlookWeights(o, weekends);
  const total = [...weights.values()].reduce((a, b) => a + b, 0);
  return Object.fromEntries(
    SCENARIOS.map((s) => [
      s.key,
      total
        ? Math.round((weekends.filter((w) => patternOf(w.d) === s.key).reduce((a, w) => a + weights.get(w.y)!, 0) / total) * 100) / 100
        : 0,
    ]),
  ) as Record<ScenarioKey, number>;
}

/**
 * Plain words for one outlook value, written to follow "it" or the outlook's name, e.g. "says a wetter than normal
 * stretch is 70% likely" or "doesn't favor warm or cold".
 */
export function chanceText(c: Chance, kind: "temp" | "prcp"): string {
  if (c.cat === "EC") return kind === "temp" ? "doesn't favor warm or cold" : "doesn't favor wet or dry";
  const what =
    kind === "temp"
      ? { Above: "a warmer than normal stretch is", Below: "a colder than normal stretch is", Normal: "near-normal temperatures are" }
      : { Above: "a wetter than normal stretch is", Below: "a drier than normal stretch is", Normal: "near-normal rain is" };
  return `says ${what[c.cat]} ${c.prob}% likely`;
}

// ---- Track record in past race weeks ----

/** The last outlook of each kind NOAA issued before each past race week (scripts/outlooks.py archive). */
export const OUTLOOK_ARCHIVE = archiveFile as unknown as (Outlook & { y: number })[];

export interface Skill {
  product: OutlookProduct;
  races: number;
  /** Average chance given to the pattern that actually happened, without and with the outlook. */
  without: number;
  with: number;
  helped: number;
  hurt: number;
}

/**
 * How much each kind of outlook helped in past race weeks. For each race, the odds are worked out from the other
 * race years (so a year never predicts itself), with and without that year's outlook, and we note the chance each
 * gave to the pattern that actually happened.
 */
export function outlookSkill(archive = OUTLOOK_ARCHIVE, weekends = RACE_WEEKENDS): Skill[] {
  return PRODUCT_ORDER.flatMap((product) => {
    const rows = archive.filter((a) => a.product === product);
    if (!rows.length) return [];
    let without = 0;
    let withIt = 0;
    let helped = 0;
    let hurt = 0;
    let races = 0;
    for (const a of rows) {
      const race = weekends.find((w) => w.y === a.y);
      if (!race) continue;
      const others = weekends.filter((w) => w.y !== a.y);
      const actual = patternOf(race.d);
      const even: Pick<Outlook, "temp" | "prcp"> = { temp: { cat: "EC", prob: 33 }, prcp: { cat: "EC", prob: 33 } };
      const b = outlookOdds(even, others)[actual];
      const o = outlookOdds(a, others)[actual];
      without += b;
      withIt += o;
      if (o > b) helped++;
      if (o < b) hurt++;
      races++;
    }
    return races ? [{ product, races, without: without / races, with: withIt / races, helped, hurt }] : [];
  });
}
