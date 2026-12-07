import type { Period } from "@/content/schema";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-02" → "Feb 2026", "2026" → "2026". */
export function formatDate(value: string | undefined): string {
  if (!value) return "";
  const [year, month] = value.split("-");
  if (!month) return year;
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

/** Machine-readable value for <time dateTime>. */
export function isoDate(value: string | undefined): string | undefined {
  return value || undefined;
}

export function formatPeriod(period: Period): string {
  const end = period.end === "present" ? "Present" : formatDate(period.end);
  return `${formatDate(period.start)} – ${end}`;
}

export function isCurrent(period: Period): boolean {
  return period.end === "present";
}

/** Sort key: later dates first. "present" sorts after every real date. */
export function periodSortKey(period: Period): string {
  return `${period.end === "present" ? "9999-99" : period.end}|${period.start}`;
}

/** Whole months between two "YYYY-MM" values, counting both ends. */
export function monthsBetween(start: string, end: string): number {
  const [sy, sm] = start.split("-").map(Number);
  const [ey, em] = end.split("-").map(Number);
  return (ey - sy) * 12 + (em - sm) + 1;
}

/** "1 yr 3 mos", "8 mos". `today` is "YYYY-MM" for roles that are still running. */
export function formatDuration(period: Period, today: string): string {
  const months = Math.max(1, monthsBetween(period.start, period.end === "present" ? today : period.end));
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [];
  if (years) parts.push(`${years} yr${years > 1 ? "s" : ""}`);
  if (rest) parts.push(`${rest} mo${rest > 1 ? "s" : ""}`);
  return parts.join(" ");
}

export function yearOf(value: string | undefined): string {
  return value ? value.slice(0, 4) : "";
}
