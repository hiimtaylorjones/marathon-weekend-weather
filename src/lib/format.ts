/** 13 -> "1 PM", 5 -> "5 AM". */
export function hourLabel(h: number): string {
  if (h === 12) return "12 PM";
  return h > 12 ? `${h - 12} PM` : `${h} AM`;
}

/** Decimal local hours as a clock time: 4.5 -> "4:30 AM", 12.5 -> "12:30 PM". */
export function clock(h: number): string {
  const m = Math.round((h % 1) * 60);
  const [hour, half] = hourLabel(Math.floor(h)).split(" ");
  return `${hour}:${String(m).padStart(2, "0")} ${half}`;
}

/**
 * El Niño strength (ONI, °C) as how far the central Pacific runs from normal in °F, e.g. "4.9°F warmer than normal".
 * A difference converts at 1.8 °F per °C, with no 32-degree offset.
 */
export const pacificF = (oni: number) => `${Math.abs(oni * 1.8).toFixed(1)}°F`;
export const pacificText = (oni: number) => `${pacificF(oni)} ${oni < 0 ? "cooler" : "warmer"} than normal`;

/** "2027-01-07" -> 7 */
export const dayOfMonth = (iso: string) => Number(iso.slice(8, 10));
