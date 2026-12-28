/** Whether a plan limit is being used faster than its window passes. */
import type { QuotaMeter } from "../../loop/agentAccount";

export type LimitPace = "ahead" | "on" | "under";

/** How far from an even pace still counts as on it, in percent of the limit. */
const ON_PACE_PERCENT = 5;

const UNIT_MS = { D: 24 * 60 * 60_000, H: 60 * 60_000, M: 60_000 } as const;

/** The length of an ISO 8601 window (`PT5H`, `P7D`); null for one oren can't read, such as a calendar month. */
export function windowMs(window: string | null | undefined): number | null {
  const parts = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(window ?? "");
  if (!parts) return null;
  const [days, hours, minutes] = parts.slice(1).map((part) => Number(part ?? 0));
  return days! * UNIT_MS.D + hours! * UNIT_MS.H + minutes! * UNIT_MS.M || null;
}

export function percentLeft(meter: QuotaMeter): number {
  return Math.max(0, Math.min(100, 100 - (meter.usedPercent ?? 0)));
}

/** What would be left by now at an even pace; null when the window's length or reset isn't known. */
export function evenPaceLeft(meter: QuotaMeter, now: number): number | null {
  const length = windowMs(meter.window);
  const resetsAt = Date.parse(meter.resetsAt ?? "");
  if (length === null || Number.isNaN(resetsAt)) return null;
  return Math.max(0, Math.min(100, ((resetsAt - now) / length) * 100));
}

export function paceOf(meter: QuotaMeter, now: number): LimitPace | null {
  const even = evenPaceLeft(meter, now);
  if (even === null) return null;
  const ahead = even - percentLeft(meter);
  return ahead > ON_PACE_PERCENT ? "ahead" : ahead < -ON_PACE_PERCENT ? "under" : "on";
}

/** "2d 4h", "3h 20m", "12m": how long until `resetsAt`; null without one. */
export function resetsIn(resetsAt: string | null | undefined, now: number): string | null {
  const left = Date.parse(resetsAt ?? "") - now;
  if (Number.isNaN(left)) return null;
  if (left < UNIT_MS.M) return "now";
  const [days, hours, minutes] = [left / UNIT_MS.D, (left % UNIT_MS.D) / UNIT_MS.H, (left % UNIT_MS.H) / UNIT_MS.M].map(Math.floor);
  if (days) return hours ? `${days}d ${hours}h` : `${days}d`;
  if (hours) return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
  return `${minutes}m`;
}
