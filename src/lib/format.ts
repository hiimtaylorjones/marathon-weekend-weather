/** 13 -> "1 PM", 5 -> "5 AM". */
export function hourLabel(h: number): string {
  if (h === 12) return "12 PM";
  return h > 12 ? `${h - 12} PM` : `${h} AM`;
}

/** "2027-01-07" -> 7 */
export const dayOfMonth = (iso: string) => Number(iso.slice(8, 10));
