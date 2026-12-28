import { describe, expect, it } from "vitest";

import { CHART_HEIGHT, linePath, niceScale, xOf, yOf } from "./chartGeometry";

describe("chart geometry", () => {
  it("the scale is round and covers the peak", () => {
    expect(niceScale(87.3, 0.01)).toEqual({ max: 100, ticks: [0, 50, 100] });
    expect(niceScale(3.1, 0.01)).toEqual({ max: 4, ticks: [0, 1, 2, 3, 4] });
    expect(niceScale(0, 1)).toEqual({ max: 0, ticks: [0] });
    // Whole tokens: no "1, 1, 2, 2".
    expect(niceScale(2, 1).ticks).toEqual([0, 1, 2]);
  });

  it("the line never dips under the quiet days around a busy one", () => {
    const values = [0, 0, 90, 0, 0, 10, 80];
    const path = linePath(values.map((value, index) => ({ x: xOf(index, values.length), y: yOf(value, 100) })));
    const ys = [...path.matchAll(/,(-?[\d.]+)/g)].map((match) => Number(match[1]));
    expect(Math.max(...ys)).toBeLessThanOrEqual(CHART_HEIGHT);
    expect(path).not.toContain("NaN");
  });

  it("a single stretch is a flat line", () => {
    expect(linePath([{ x: 0, y: 20 }])).toBe("M0.00,20.00 L960.00,20.00");
  });
});
