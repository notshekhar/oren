/** The usage chart's geometry: a readable scale, and a smooth line that never dips below the points it joins. */

export const CHART_WIDTH = 960;
export const CHART_HEIGHT = 260;
/** Room for the top gridline's stroke. */
const PLOT_TOP = 8;
const TICKS = 4;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Scale {
  readonly max: number;
  readonly ticks: readonly number[];
}

/** Round steps (1, 2, 5 × a power of ten) that cover `peak`; `minStep` keeps labels from repeating. */
export function niceScale(peak: number, minStep: number): Scale {
  if (peak <= 0) return { max: 0, ticks: [0] };
  const rough = peak / TICKS;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const factor = [1, 2, 5, 10].find((step) => rough / magnitude <= step) ?? 10;
  const step = Math.max(factor * magnitude, minStep);
  const count = Math.ceil(peak / step);
  return { max: count * step, ticks: Array.from({ length: count + 1 }, (_, index) => index * step) };
}

export function yOf(value: number, max: number): number {
  return max === 0 ? CHART_HEIGHT : CHART_HEIGHT - (value / max) * (CHART_HEIGHT - PLOT_TOP);
}

export function xOf(index: number, count: number): number {
  return count < 2 ? 0 : (index * CHART_WIDTH) / (count - 1);
}

/** Fritsch–Carlson tangents: the curve through the points stays monotone between them. */
function tangents(points: readonly Point[]): number[] {
  const slopes = points.slice(1).map((point, index) => (point.y - points[index]!.y) / (point.x - points[index]!.x));
  const out = points.map((_, index) => {
    const [before, after] = [slopes[index - 1], slopes[index]];
    if (before === undefined || after === undefined) return before ?? after ?? 0;
    return before * after <= 0 ? 0 : (before + after) / 2;
  });
  slopes.forEach((slope, index) => {
    if (slope === 0) {
      out[index] = 0;
      out[index + 1] = 0;
      return;
    }
    const steepness = Math.hypot(out[index]! / slope, out[index + 1]! / slope);
    if (steepness <= 3) return;
    out[index]! *= 3 / steepness;
    out[index + 1]! *= 3 / steepness;
  });
  return out;
}

/** The smooth line through `points`, as an SVG path; a single point is a flat line across. */
export function linePath(points: readonly Point[]): string {
  const [first] = points;
  if (!first) return "";
  const at = (x: number, y: number) => `${x.toFixed(2)},${y.toFixed(2)}`;
  if (points.length === 1) return `M${at(0, first.y)} L${at(CHART_WIDTH, first.y)}`;
  const slopes = tangents(points);
  const curves = points.slice(1).map((to, index) => {
    const from = points[index]!;
    const third = (to.x - from.x) / 3;
    return `C${at(from.x + third, from.y + slopes[index]! * third)} ${at(to.x - third, to.y - slopes[index + 1]! * third)} ${at(to.x, to.y)}`;
  });
  return [`M${at(first.x, first.y)}`, ...curves].join(" ");
}

export function areaPath(line: string): string {
  return line && `${line} L${CHART_WIDTH},${CHART_HEIGHT} L0,${CHART_HEIGHT} Z`;
}
