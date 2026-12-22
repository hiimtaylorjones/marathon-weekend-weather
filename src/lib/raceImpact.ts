import type { ScenarioKey } from "./types";

/**
 * How race-morning weather changed finish times at past Marathon Weekends, and what each scenario means on course.
 * Percentages come from scripts in the project's race-impact analysis (marathon medians 2000-2026 from MarathonGuide,
 * half-marathon times 1999-2026 from HalfRuns, weather from Orlando International Airport hourly readings).
 * Each year's time is compared with the long-run trend first, because the field has slowed by over an hour since
 * 2000 as more run-walkers joined. Then morning types are compared with mild mornings.
 */

export type MorningType = "mild" | "sticky" | "cold";

export interface MorningEffect {
  label: string;
  /** Plain description used in the pop-up. */
  means: string;
  /** Past races of this type: [half, marathon]. */
  years: [number, number];
  /** % slower than a mild morning for the typical finisher. */
  half: number;
  full: number;
  /** True when the gap is smaller than the year-to-year noise (about ±1%). */
  withinNoise: boolean;
}

export const MORNING_EFFECTS: Record<MorningType, MorningEffect> = {
  mild: {
    label: "Mild",
    means: "Starts between about 45°F and 60°F, not sticky",
    years: [14, 9],
    half: 0,
    full: 0,
    withinNoise: false,
  },
  sticky: {
    label: "Warm and sticky",
    means:
      "Starts around 60°F or warmer with a dew point close behind, so sweat can't cool you",
    years: [6, 9],
    half: 2.3,
    full: 1.4,
    withinNoise: false,
  },
  cold: {
    label: "Cold start",
    means: "Under 45°F at the start",
    years: [4, 7],
    half: 1.6,
    full: 0.6,
    withinNoise: true,
  },
};

/** Typical finish times today, used to turn percentages into minutes. */
export const TYPICAL_FINISH_MIN = { half: 187, full: 363 };

export const minutesOf = (pct: number, race: "half" | "full") =>
  Math.round((pct / 100) * TYPICAL_FINISH_MIN[race]);

export type Climate = "warm" | "cold";

export const CLIMATES: { key: Climate; label: string; hint: string }[] = [
  {
    key: "warm",
    label: "Somewhere warm",
    hint: "Florida, the Gulf Coast, the Southwest",
  },
  {
    key: "cold",
    label: "Somewhere cold",
    hint: "The Midwest, Northeast, Canada, the mountains",
  },
];

export interface Stage {
  when: string;
  text: string;
}

export interface ClimateNote {
  /** One-line verdict for this runner. */
  verdict: string;
  feel: string;
  pace: string;
  layers: string;
}

export interface ScenarioImpact {
  morning: MorningType;
  /** Plain speed verdict for everyone. */
  verdict: string;
  /** Extra line for runners chasing a time goal. */
  goal: string;
  stages: Stage[];
  /** Start, shed, finish. */
  layers: { start: string; shed: string; finish: string };
  footing?: string;
  climate: Record<Climate, ClimateNote>;
}

export const SCENARIO_IMPACT: Record<ScenarioKey, ScenarioImpact> = {
  rain: {
    morning: "sticky",
    verdict:
      "A little slower, mostly from the sticky air rather than the rain.",
    goal: "Rain on its own made no measurable difference to past finish times. The warm, sticky air that comes with it did.",
    stages: [
      {
        when: "In the corral",
        text: "Getting soaked while you wait isn't the problem in the 60s. It cools you. Stay under a poncho anyway so your socks start dry.",
      },
      {
        when: "First miles",
        text: "Wet air plus a crowded start feels easy. It isn't: hold back for the first 3 miles.",
      },
      {
        when: "After sunrise (about 7:15)",
        text: "If the rain stops, the air stays close to saturated, so sweat stops cooling you. This is where the time goes.",
      },
      {
        when: "Late miles",
        text: "Wet shoes get heavy and rub. Blisters and chafing show up after about mile 8, so it's a half and marathon problem.",
      },
    ],
    layers: {
      start:
        "A poncho or trash bag over your race clothes. Skip the sweatshirt: it soaks up water and you won't need the warmth.",
      shed: "Ditch the poncho in the corral just before your group starts, or at the first mile if it's still pouring.",
      finish:
        "A dry shirt and socks in your bag. Damp clothes get cold fast once you stop.",
    },
    footing:
      "Painted lines, metal plates, drain covers, park pavers and boardwalk planks get slick, and the field bunches up at tight turns and puddles. Shorten your stride on corners.",
    climate: {
      warm: {
        verdict: "Close to your usual training morning.",
        feel: "This is a normal winter morning at home. You'll be used to the sticky air.",
        pace: "Run your planned pace and drink as you usually do.",
        layers:
          "You'll be tempted to skip the poncho. Take one for the wait so your feet start dry.",
      },
      cold: {
        verdict: "Likely slower for you than the average shows.",
        feel: "After months of dry 30s, a 62°F soggy morning will feel like summer, and your body hasn't adapted to sweating in it.",
        pace: "Start 15 to 30 seconds per mile slower than your goal and add salt or electrolytes early.",
        layers:
          "No warm layers at all: shorts, singlet or tee, and a poncho for the wait.",
      },
    },
  },
  front: {
    morning: "cold",
    verdict:
      "A slow wet morning, then fast-feeling cold ones. Races after the front rarely get slower.",
    goal: "Cold starts were no faster than mild ones in past years. Once the front passes, the wind is what to watch.",
    stages: [
      {
        when: "In the corral",
        text: "On the wet morning, the risk is standing soaked for an hour. On the cold mornings after, it's wind chill while you wait.",
      },
      {
        when: "First miles",
        text: "Cold legs feel stiff for a mile or two. Let them warm up before you pick up the pace.",
      },
      {
        when: "After sunrise (about 7:15)",
        text: "Dry, cool air after a front is close to ideal for running. Runners near the front of the field can have a good day.",
      },
      {
        when: "Late miles",
        text: "Walkers and run-walkers in wet clothes and a 15 mph wind get chilled over 5 to 7 hours. Keep a dry layer handy.",
      },
    ],
    layers: {
      start:
        "Poncho on the wet day. On the cold days, dress as if it were 15°F warmer than it is, with a throwaway sweatshirt, gloves and an ear band on top.",
      shed: "Gloves and ear band come off around mile 3. The sweatshirt goes in the corral or the first mile.",
      finish:
        "A warm, dry layer right away. The wind gets you once you stop moving.",
    },
    footing:
      "On the morning after the rain, the course can still be wet in shaded backstage areas. Watch the painted lines.",
    climate: {
      warm: {
        verdict:
          "The cold days will feel colder to you than the thermometer says.",
        feel: "A 40°F windy start is a rare winter morning at home. Expect it to feel raw.",
        pace: "Your pace should be fine once you warm up. The bigger risk is getting chilled in the corral.",
        layers:
          "Bring more throwaways than you think: a sweatshirt, gloves, and a trash bag to block the wind.",
      },
      cold: {
        verdict: "The cold days will feel like a good training day.",
        feel: "A 40°F start is a normal long-run morning for you, and the dry air will feel easy.",
        pace: "This is your best shot at a fast time this weekend.",
        layers:
          "You'll likely want less than other runners: a light throwaway and gloves will do.",
      },
    },
  },
  cold: {
    morning: "cold",
    verdict:
      "About the same as a mild morning. Cold doesn't make the field faster here.",
    goal: "Past cold starts showed no clear change in finish times compared with mild ones. Being too bundled or too chilled costs more than the cold itself.",
    stages: [
      {
        when: "In the corral",
        text: "Clear skies mean the coldest part of the day is right at the start. You may stand still for up to an hour.",
      },
      {
        when: "First miles",
        text: "Hands and legs take a mile or two to warm up. Don't sprint to get warm.",
      },
      {
        when: "After sunrise (about 7:15)",
        text: "The sun warms things fast. Dry air feels great, but you'll still sweat more than you notice.",
      },
      {
        when: "Late miles",
        text: "A near-freezing marathon start can still be in the 60s by the last finishers. Dress for the middle of the race, not the start.",
      },
    ],
    layers: {
      start:
        "Dress as if it were 15°F warmer than it is, with a throwaway fleece, gloves and an ear band on top. Add a mylar blanket or hand warmers for the wait.",
      shed: "The fleece goes in the corral or the first mile. Gloves and ear band by mile 3 to 5. Arm sleeves can be pushed down after sunrise.",
      finish: "A warm layer and dry socks right after the finish.",
    },
    climate: {
      warm: {
        verdict: "This will feel really cold to you.",
        feel: "A 38°F start is colder than almost any morning you've trained in.",
        pace: "Expect the first miles to feel stiff, then settle into your normal pace.",
        layers:
          "Err toward more throwaways and gloves. You can always toss them, but you can't add them.",
      },
      cold: {
        verdict: "This will feel like a normal training morning.",
        feel: "A 38°F start is everyday weather where you trained, and by sunrise it will feel mild.",
        pace: "Run your goal pace. The bigger risk is overheating late if you overdress.",
        layers:
          "Pack lighter than the Florida runners around you: a light throwaway and gloves are plenty.",
      },
    },
  },
  dry: {
    morning: "sticky",
    verdict:
      "The slowest pattern for most runners. Warm, sticky starts cost the most time.",
    goal: "In the warmest, stickiest years, about 17% fewer marathoners ran Boston-qualifying times. The faster you plan to run, the more it costs.",
    stages: [
      {
        when: "In the corral",
        text: "It's already in the 60s before dawn. Drink water while you wait, but don't overdo it.",
      },
      {
        when: "First miles",
        text: "Under the lights it feels fine. Hold back anyway: the heat catches up with you later.",
      },
      {
        when: "After sunrise (about 7:15)",
        text: "The sun comes out and the temperature climbs fast. Half and marathon runners feel it in the second half.",
      },
      {
        when: "Late miles",
        text: "Marathoners finishing after 10 AM run in the high 70s or 80s. Take water and ice at every stop, and walk breaks are fine.",
      },
    ],
    layers: {
      start:
        "Singlet and shorts. An old tee for the wait is all the throwaway you need.",
      shed: "Toss the tee in the corral.",
      finish:
        "Shade, fluids and salt. Sit down somewhere cool before the next race day.",
    },
    climate: {
      warm: {
        verdict: "Hard for everyone, but you're the best prepared.",
        feel: "This is a warm morning even by Florida standards, but your body knows how to sweat in it.",
        pace: "Slow down a little from your goal pace, and stick to your usual fluids and salt.",
        layers: "Nothing beyond what you train in.",
      },
      cold: {
        verdict: "Expect this to cost you more than the average.",
        feel: "You trained in the cold, so your body hasn't adapted to heat. A 65°F sticky start will feel like a summer race.",
        pace: "Start 30 to 60 seconds per mile slower than your goal and add walk breaks early, before you need them.",
        layers:
          "Leave the throwaways at home. Bring a visor, sunscreen and electrolytes.",
      },
    },
  },
};
