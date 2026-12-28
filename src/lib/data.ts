import raceFile from "../../data/race-weekends.json";
import hourlyFile from "../../data/hourly.json";
import climateFile from "../../data/jan7-10-1950-2026.json";
import type { ClimateYear, HourlyDay, RaceDay, RaceWeekend, Scenario } from "./types";

export const RACE_WEEKENDS = (raceFile as unknown as { race: RaceWeekend[] }).race;
export const HOURLY = hourlyFile as unknown as Record<string, HourlyDay>;
export const CLIMATE = climateFile as unknown as ClimateYear[];

/** Race week being forecast. */
export const TARGET = {
  year: 2027,
  dates: ["2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"] as const,
  /** Expected DJF Oceanic Niño Index. Update as CPC outlooks change. */
  expectedOni: 2.5,
};

/** Years in the race era with no in-person race. */
export const NO_RACE: Record<number, string> = { 2021: "No in-person race" };

/** Cutoffs that define the scenarios. */
export const THRESHOLDS = {
  wetInches: 0.1,
  coldLowF: 45,
  elNinoOni: 0.5,
  strongOni: 1.4,
  hotHighF: 80,
  coolHighF: 60,
};

/** 2026 race windows (thecastlerun.com schedule) with the 16-minute-mile limit. */
export const RACE_DAYS: RaceDay[] = [
  {
    day: "Thu",
    race: "5K",
    window: [5, 7.75],
    windowNote: "5K race window 5:00 to 7:45 AM",
    // New 2027 format (runDisney 5K page): seven start groups from 4:30 AM, the last starting
    // by about 8:08 AM; at the 16-minute-mile limit its 3.1 miles take about 50 minutes.
    upcoming: {
      window: [4.5, 9],
      windowNote:
        "2027 5K window 4:30 to about 9:00 AM: seven start groups go between 4:30 and about 8:10, and the last group has about 50 minutes at the 16-minute-mile limit",
    },
  },
  { day: "Fri", race: "10K", window: [5, 8], windowNote: "10K race window 5:00 to 8:00 AM, at the 16-minute-mile pace limit" },
  { day: "Sat", race: "Half", window: [5, 9.75], windowNote: "Half race window 5:00 to 9:45 AM, at the 16-minute-mile pace limit" },
  {
    day: "Sun",
    race: "Marathon",
    window: [4.5, 12.5],
    windowNote:
      "Marathon race window 4:30 AM to 12:30 PM: the last corral leaves around 5:30 and has 7 hours at the 16-minute-mile limit",
  },
];

export const SCENARIOS: Scenario[] = [
  {
    key: "rain",
    name: "Mild, with a rainy front",
    phrase: "mild weather with a rainy front",
    short: "Rainy front",
    color: "var(--rain)",
    blurb:
      "Humid mornings in the 50s or 60s and real rain on at least one race day. Storms shortened the 2024 half on its rainy Saturday.",
    plan: [
      "Poncho or trash bag for the corral",
      "Dry shoes and socks for each day",
      "Anti-chafe everywhere; wet fabric rubs",
      "Phone and fuel in zip bags; expect delays",
    ],
  },
  {
    key: "front",
    name: "Rain and a cold snap",
    headline: "Rainy with a cold snap",
    phrase: "a rainy front and a cold snap",
    short: "Rain and cold",
    color: "var(--front)",
    blurb:
      "Rain on at least one day and at least one morning at 45°F or below. In 2017 lightning cancelled the half on the wet Saturday, and the marathon started at 36°F the next day.",
    plan: [
      "Poncho for the first days",
      "Throwaway sweatshirt, pants and gloves for the weekend",
      "Mylar blanket while you wait",
      "Dress for about 15°F warmer than the start",
    ],
  },
  {
    key: "cold",
    name: "Cold and dry",
    phrase: "cold, dry weather",
    short: "Cold and dry",
    color: "var(--cold)",
    blurb:
      "Clear, dry air with at least one morning at 45°F or below, sometimes near freezing as in 2010. The most common race weekend so far.",
    plan: [
      "Layers you can drop: old fleece, gloves, ear band",
      "Long sleeve and tights if it stays in the 30s",
      "Hand warmers for the corral",
      "Warm, dry clothes right after each finish",
    ],
  },
  {
    key: "dry",
    name: "Warm, no rain",
    phrase: "warm weather with no rain",
    short: "Warm, no rain",
    color: "var(--warm)",
    blurb:
      "No real rain and no cold morning. Starts near 60°F, highs in the 80s. 2020 ran a shortened marathon in record heat.",
    plan: [
      "Singlet and shorts; skip throwaways",
      "Electrolytes daily, not only race days",
      "Visor, sunscreen, cooling towel for late miles",
      "Go easy on park walking between races",
    ],
  },
];

/** First and latest race years in the data, for labels that move as data is added. */
export const FIRST_RACE_YEAR = Math.min(...RACE_WEEKENDS.map((w) => w.y));
export const LATEST_RACE_YEAR = Math.max(...RACE_WEEKENDS.map((w) => w.y));
export const RACE_ERA_LABEL = `Race weekends, ${FIRST_RACE_YEAR} to ${LATEST_RACE_YEAR}`;
