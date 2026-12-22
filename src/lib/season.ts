/** Plain-language summary of the last 30 days in Orlando, for the Current El Niño season tab. */

export interface Window30 {
  /** Average high and low, °F. */
  hi: number;
  lo: number;
  /** Total rain, inches. */
  rain: number;
  /** Days with 0.10" or more. */
  wet: number;
}

export interface Verdict {
  title: string;
  text: string;
}

/** "Warmer" and "wetter" need to clear these gaps from average before the summary says so. */
const NIGHT_GAP_F = 2;
const WET_RATIO = 1.25;
const DRY_RATIO = 0.75;

function rainPhrase(ratio: number): string {
  if (ratio >= 1.75) return `About ${ratio.toFixed(0)}× the average rain`;
  const pct = Math.round((ratio - 1) * 100);
  if (Math.abs(pct) < 5) return "About the average amount of rain";
  return `${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} rain than average`;
}

/** Built from the numbers, so it keeps up with the daily refresh. */
export function seasonVerdict(now: Window30, normal: Window30): Verdict {
  const ratio = now.rain / normal.rain;
  const night = Math.round(now.lo - normal.lo);
  const day = Math.round(now.hi - normal.hi);
  const wet = ratio >= WET_RATIO;
  const dry = ratio <= DRY_RATIO;
  const warmNights = night >= NIGHT_GAP_F;
  const coolNights = night <= -NIGHT_GAP_F;

  const title = `${wet ? "Wet" : dry ? "Dry" : "Near-average rain"}, with ${warmNights ? "warm" : coolNights ? "cool" : "near-average"} nights.`;
  const nights = night === 0 ? "nights right at average" : `nights ${Math.abs(night)}° ${night > 0 ? "warmer" : "cooler"} than average`;
  const days = day === 0 ? "right at average" : `${Math.abs(day)}° ${day > 0 ? "above" : "below"} average`;
  const facts = `${rainPhrase(ratio)} and ${nights}, while days are ${days}.`;

  let meaning: string;
  if (wet && warmNights) {
    const clouds = day <= 0 ? " Clouds and rain keep days from heating up and nights from cooling off." : "";
    meaning = `${clouds} That is what a strong El Niño usually does to Florida, so this one is showing up as predicted.`;
  } else if (wet) {
    meaning = " Extra rain is what a strong El Niño usually brings to Florida, so that part is showing up as predicted.";
  } else {
    meaning = " A strong El Niño usually makes Florida wetter than this, so it isn't clearly showing up in Orlando right now.";
  }
  return { title, text: facts + meaning };
}

/** How strongly the 30 days before race week have tracked race week itself, from a correlation. */
export function linkWords(r: number): "almost nothing" | "a little" | "a fair amount" {
  if (r >= 0.4) return "a fair amount";
  return r >= 0.2 ? "a little" : "almost nothing";
}
