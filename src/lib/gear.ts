import type { ScenarioKey } from "./types";

/**
 * Packing guidance for Marathon Weekend. Hand-written from Taylor's early packing list (throwaway layers, poncho,
 * spare shoes and socks, anti-chafe) plus general running advice, pitched at each scenario's race-era temperatures.
 * General advice only, not official race guidance.
 */

export interface RaceGear {
  /** Matches RACE_DAYS[i].race. */
  race: string;
  distance: string;
  /** Everything you bring whatever the weather. */
  base: string[];
}

export const RACE_GEAR: RaceGear[] = [
  {
    race: "5K",
    distance: "3.1 miles",
    base: [
      "Bib and safety pins (or bib clips)",
      "Shoes and socks you've already run in",
      "Shorts or tights and a tech shirt, nothing new on race day",
      "A layer you don't mind leaving behind for the pre-dawn wait",
      "Phone, for photos and to find your group after",
      "Small water bottle for the walk in and the wait",
    ],
  },
  {
    race: "10K",
    distance: "6.2 miles",
    base: [
      "Bib and pins",
      "Tested shoes and socks",
      "Running clothes you've worn on a long run",
      "Anti-chafe on feet, seams and straps",
      "Throwaway layer for the corral",
      "One gel or chews if you fuel on hour-long runs",
    ],
  },
  {
    race: "Half",
    distance: "13.1 miles",
    base: [
      "Bib and pins",
      "Tested shoes and socks",
      "Running clothes you've worn on a long run",
      "Anti-chafe everywhere that rubs, plus blister patches",
      "Fuel for 2 to 4 hours: 2 or 3 gels or chews, electrolyte tabs",
      "Throwaway layer for the corral",
      "Visor or cap and sunscreen: sunrise is around 7:20, so slower finishers run in sun",
      "Dry shirt, socks and sandals for after the finish",
    ],
  },
  {
    race: "Marathon",
    distance: "26.2 miles",
    base: [
      "Bib and pins",
      "Your best-tested shoes and socks",
      "Running clothes you've worn past 18 miles",
      "Anti-chafe everywhere that rubs, plus a pocket stick to reapply mid-race",
      "Fuel for 4 to 7 hours: a gel every 30 to 45 minutes, plus electrolytes or salt",
      "Throwaway layers for a 4:30 start that can be cool even in a warm year",
      "Visor, sunglasses and sunscreen for the late miles",
      "Blister patches and a few tissues in a pocket",
      "Dry shirt, socks, sandals and a warm layer for after the finish",
    ],
  },
];

/** Extras for anyone running all four (Dopey) or several races. */
export const MULTI_RACE_GEAR: string[] = [
  "Two pairs of broken-in shoes, so one pair dries while you run in the other",
  "At least one pair of running socks per race, plus spares",
  "One cheap throwaway layer per morning, or a thrift-store bag of them",
  "A full-size tube of anti-chafe; four mornings use more than you expect",
  "Zip bags for phone and fuel, and a laundry bag for damp clothes",
  "Sandals, compression or a roller for recovery between races",
  "Snacks and electrolytes for the afternoons: four 3 AM wake-ups add up",
];

export type GearShiftKind = "add" | "swap" | "skip";

export interface GearShift {
  kind: GearShiftKind;
  text: string;
}

export interface ScenarioGear {
  /** One line on what this weather means for clothing. */
  headline: string;
  /** Changes for every race. */
  all: GearShift[];
  /** Extra notes for one race, keyed by RACE_DAYS[i].race. */
  byRace: Partial<Record<string, GearShift[]>>;
}

export const SCENARIO_GEAR: Record<ScenarioKey, ScenarioGear> = {
  rain: {
    headline: "Mild and humid, so dress for the 60s, but keep yourself and your feet as dry as you can.",
    all: [
      { kind: "add", text: "Poncho or a trash bag with head and arm holes for the corral" },
      { kind: "add", text: "Zip bags for phone, fuel and anything paper" },
      { kind: "add", text: "Extra anti-chafe: wet fabric rubs much more" },
      { kind: "swap", text: "Cotton anything for synthetic or wool socks and shirts" },
      { kind: "swap", text: "A visor for a brimmed cap, to keep rain off your face or glasses" },
      { kind: "skip", text: "The heavy sweatshirt: it soaks up rain and it won't be cold" },
    ],
    byRace: {
      "5K": [{ kind: "add", text: "A spare pair of shoes for the 10K, as wet shoes rarely dry in a day" }],
      "10K": [{ kind: "add", text: "Newspaper or paper towels to stuff in wet shoes afterwards" }],
      Half: [
        {
          kind: "add",
          text: "Patience and a layer for a weather hold: storms shortened the 2024 half, and lightning can delay or stop a start",
        },
      ],
      Marathon: [
        { kind: "add", text: "Dry socks in a pocket zip bag for a mid-race change if your feet are soaked" },
        { kind: "add", text: "A full dry change of clothes for after the finish" },
      ],
    },
  },
  front: {
    headline: "Pack two outfits: rain gear for the wet days and cold-weather layers for the days after the front clears.",
    all: [
      { kind: "add", text: "Poncho or trash bag for the wet mornings" },
      { kind: "add", text: "Throwaway sweatshirt, pants and gloves for the cold, windy mornings" },
      { kind: "add", text: "Mylar blanket or a second trash bag to block wind in the corral" },
      { kind: "swap", text: "Shorts for tights or capris if a start is in the 30s" },
      { kind: "skip", text: "Deciding early: check each evening's forecast and lay out that morning's clothes" },
    ],
    byRace: {
      "5K": [{ kind: "add", text: "A spare pair of shoes, in case the first days are the wet ones" }],
      "10K": [{ kind: "add", text: "Dry socks and shoes for the next morning if this one is wet" }],
      Half: [
        {
          kind: "add",
          text: "Both a poncho and a warm throwaway: in 2017 lightning cancelled the wet half and the marathon started at 36°F the next day",
        },
      ],
      Marathon: [
        { kind: "add", text: "Arm sleeves, gloves and an ear band you can peel off as it warms" },
        { kind: "add", text: "Warm, dry clothes right after the finish: a cold wind chills you fast once you stop" },
      ],
    },
  },
  cold: {
    headline: "Cold, clear starts that warm into the 60s or 70s by late morning, so layer up and plan to shed.",
    all: [
      { kind: "add", text: "Throwaway fleece or sweatshirt, cheap gloves and an ear band or beanie" },
      { kind: "add", text: "Hand warmers and a mylar blanket for the corral" },
      { kind: "add", text: "Lip balm: dry air and wind" },
      { kind: "swap", text: "Short sleeves for long sleeves or arm sleeves if a start is in the 30s" },
      { kind: "swap", text: "Your usual outfit for a lighter one: dress as if it were 15°F warmer than it is, since you'll warm up running" },
      { kind: "skip", text: "The poncho and the cooling towel" },
    ],
    byRace: {
      "5K": [{ kind: "add", text: "Keep the warm layer on until your group starts; a short race never fully warms you" }],
      "10K": [{ kind: "add", text: "Gloves you're happy to toss once your hands warm up" }],
      Half: [{ kind: "add", text: "Arm sleeves you can push down as the sun comes up" }],
      Marathon: [
        { kind: "add", text: "Sunscreen anyway: a near-freezing start can still be in the 60s by the last finishers" },
        { kind: "add", text: "A warm layer and dry socks for after the finish" },
      ],
    },
  },
  dry: {
    headline: "Warm and muggy before sunrise and hot by late morning, so dress light and drink early.",
    all: [
      { kind: "add", text: "Electrolytes every day, not only on race mornings" },
      { kind: "add", text: "Visor, sunglasses and sunscreen" },
      { kind: "add", text: "A cooling towel or a sleeve for ice" },
      { kind: "swap", text: "Your shirt for a singlet and shorts, and thick socks for thin ones" },
      { kind: "skip", text: "Most throwaways: an old tee for the wait is plenty" },
      { kind: "skip", text: "Long park days between races; heat stacks up over four mornings" },
    ],
    byRace: {
      "5K": [{ kind: "add", text: "Water before the start: the late groups finish near 9:00 in sun" }],
      "10K": [{ kind: "add", text: "A handheld or extra fluid if you sweat heavily" }],
      Half: [{ kind: "add", text: "Extra salt or electrolytes for the second half, after sunrise" }],
      Marathon: [
        { kind: "add", text: "A slower plan with walk breaks: 2020's marathon was shortened in record heat" },
        { kind: "add", text: "Ice or cold water in your hat or towel at aid stations in the late miles, where it's offered" },
      ],
    },
  },
};
