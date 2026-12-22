/** 13 -> "1 PM", 5 -> "5 AM". */
export function hourLabel(h: number): string {
  if (h === 12) return "12 PM";
  return h > 12 ? `${h - 12} PM` : `${h} AM`;
}

/** El Niño index with its sign, e.g. "+2.22" or "-0.76". */
export const oniText = (oni: number) => `${oni > 0 ? "+" : ""}${oni.toFixed(2)}`;

/** "2027-01-07" -> 7 */
export const dayOfMonth = (iso: string) => Number(iso.slice(8, 10));
