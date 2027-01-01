/** The same brush, going across: straight on, or wherever `middle` takes it. */
import { arrival, type Dab, hash, hasRunDry, laneOf, type Painting, SHADED_FROM, tidied, toneOf } from "./brush";

export interface Stroke {
  readonly part: string;
  /** All in pixels of the painting. */
  readonly from: number;
  readonly to: number;
  readonly middle: (along: number) => number;
  readonly thickness: number;
  readonly lanes: number;
  /** For a stroke that is some of another one's lanes. */
  readonly firstLane?: number;
  /** Where the paint begins to run out; it is gone at `to`. */
  readonly runsOutAt?: number;
  /** The end that another stroke carries on from, without a seam. */
  readonly joins?: "start" | "end";
}

/** Pixels of a stroke that show as much of the brush as one turn of the big ring. */
const TURN = 95;
/** The bristles don't all touch down at once. */
const RAGGED = 3;

function dabAt(along: number, side: number, stroke: Stroke): Dab | null {
  const { part, from, to, middle, thickness, lanes, firstLane = 0, runsOutAt = Infinity, joins } = stroke;
  const offset = side + 0.5 - middle(along);
  const across = offset / (thickness / 2);
  if (Math.abs(across) > 1) return null;
  const bristle = Math.floor(offset + thickness / 2) + firstLane * 7;
  if (joins !== "start" && along < from + Math.floor(hash(bristle, 31) * RAGGED)) return null;
  if (joins !== "end" && along >= to - Math.floor(hash(bristle, 37) * RAGGED)) return null;
  if (along > runsOutAt && hasRunDry(bristle, along - runsOutAt, to - runsOutAt)) return null;
  const lane = firstLane + laneOf(across, lanes);
  return { part, x: along, y: side, tone: toneOf(lane, along / TURN, across > SHADED_FROM), at: arrival((along - from) / (to - from), lane) };
}

function dabsOf(stroke: Stroke, height: number): Dab[] {
  const length = stroke.to - stroke.from;
  const places = Array.from({ length: length * height }, (_, index) => dabAt(stroke.from + (index % length), Math.floor(index / length), stroke));
  return tidied(places.filter((dab) => dab !== null));
}

export const strokes = (width: number, height: number, all: readonly Stroke[]): Painting => ({ width, height, dabs: all.flatMap((stroke) => dabsOf(stroke, height)) });

/** A painting that goes across, going down instead. */
export const downwards = ({ width, height, dabs }: Painting): Painting => ({ width: height, height: width, dabs: dabs.map((dab) => ({ ...dab, x: dab.y, y: dab.x })) });

/** From one height to another between two places, gently at both ends. */
export function bend(from: number, to: number, startsAt: number, endsAt: number): (along: number) => number {
  return (along) => {
    const t = Math.min(1, Math.max(0, (along - startsAt) / (endsAt - startsAt)));
    return from + (to - from) * t * t * (3 - 2 * t);
  };
}
