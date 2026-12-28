/** 13 -> "1 PM", 5 -> "5 AM". */
export function hourLabel(h: number): string {
  if (h === 12) return "12 PM";
  return h > 12 ? `${h - 12} PM` : `${h} AM`;
}

/**
 * El Niño strength (ONI, °C) as how far the central Pacific runs from normal in °F, e.g. "4.9°F warmer than normal".
 * A difference converts at 1.8 °F per °C, with no 32-degree offset.
 */
export const pacificF = (oni: number) => `${Math.abs(oni * 1.8).toFixed(1)}°F`;
export const pacificText = (oni: number) => `${pacificF(oni)} ${oni < 0 ? "cooler" : "warmer"} than normal`;

/** "2027-01-07" -> 7 */
export const dayOfMonth = (iso: string) => Number(iso.slice(8, 10));
