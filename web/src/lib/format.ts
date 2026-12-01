/* How numbers and times are written on the page. No dashes anywhere. */

/* 1284 -> "1,284" */
export function int(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

/* A behaviour reading: one decimal. */
export function one(n: number): string {
  return (Math.round(n * 10) / 10).toFixed(1);
}

/* A score in karens: 27 -> "0.27" */
export function kn(score: number): string {
  return (score / 100).toFixed(2);
}

/* 3 -> "03" when the list has 12 entries, so a counter does not change width. */
export function pad(n: number, of: number): string {
  return String(n).padStart(String(of).length, '0');
}

/* An age in seconds as words: "now", "12 s ago", "2 min ago", "3 h ago", "2 d ago". */
export function ago(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 5) return 'now';
  if (s < 60) return `${s} s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
