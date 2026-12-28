import { describe, expect, it } from "vitest";

import { evenPaceLeft, paceOf, resetsIn, windowMs } from "./limitPace";

const NOW = Date.parse("2026-12-28T12:00:00Z");
/** A 5-hour window with two hours to go: an even pace has 40% left. */
const meter = (usedPercent: number) => ({ meterId: "5h", usedPercent, window: "PT5H", resetsAt: "2026-12-28T14:00:00Z" });

describe("limit pace", () => {
  it("compares what is used with how much of the window has passed", () => {
    expect(evenPaceLeft(meter(0), NOW)).toBe(40);
    expect([paceOf(meter(90), NOW), paceOf(meter(62), NOW), paceOf(meter(10), NOW)]).toEqual(["ahead", "on", "under"]);
  });

  it("says nothing without a window or a reset", () => {
    expect(paceOf({ meterId: "credits", usedPercent: 50 }, NOW)).toBeNull();
    expect(paceOf({ ...meter(5), resetsAt: null }, NOW)).toBeNull();
    expect([windowMs("P7D"), windowMs("P1M"), windowMs("P")]).toEqual([604_800_000, null, null]);
  });

  it("writes the time left in its two biggest units", () => {
    const at = (ms: number) => resetsIn(new Date(NOW + ms).toISOString(), NOW);
    expect([at(52 * 3_600_000), at(3 * 3_600_000 + 20 * 60_000), at(12 * 60_000), at(5_000)]).toEqual(["2d 4h", "3h 20m", "12m", "now"]);
  });
});
