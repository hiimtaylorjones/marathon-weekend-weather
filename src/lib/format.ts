/** 13 -> "1 PM", 5 -> "5 AM". */
export function hourLabel(h: number): string {
  if (h === 12) return "12 PM";
  return h > 12 ? `${h - 12} PM` : `${h} AM`;
}

/** 11 -> "11:00 AM", 8.67 -> "8:40 AM" */
export function clockLabel(h: number): string {
  const hr = Math.floor(h);
  const min = String(Math.round((h - hr) * 60)).padStart(2, "0");
  const [n, ap] = hourLabel(hr).split(" ");
  return `${n}:${min} ${ap}`;
}

/** "2027-01-07" -> 7 */
export const dayOfMonth = (iso: string) => Number(iso.slice(8, 10));
