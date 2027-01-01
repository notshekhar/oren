/** The paint of oren's logo: a wide brush drawn in whole pixels. The sums are the logo's own
    (`stroke()` in its draw.ts), so the same brush can paint any length and still be that brush. */
export const TONES = ["#8FAEFF", "#5A92FF", "#2F62EA", "#1C39D2"] as const;
/** Wet paint, before it takes its lane's tone, is the lightest one. */
export const WET = 0;
const EDGE = 3;

export type Tone = 0 | 1 | 2 | 3;

export interface Dab {
  /** Which of the painting's strokes it belongs to: each is painted when its moment comes. */
  readonly part: string;
  readonly x: number;
  readonly y: number;
  readonly tone: Tone;
  /** When the brush gets here, 0 to 1 of its stroke. */
  readonly at: number;
}

export interface Painting {
  /** In pixels of the painting. */
  readonly width: number;
  readonly height: number;
  readonly dabs: readonly Dab[];
}

const NEIGHBOURS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
/** The ordered dither with which the small logo's paint runs out. */
export const threshold = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;

export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const ease = (t: number): number => t * t * (3 - 2 * t);

function noise(x: number, y: number): number {
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [ease(x - left), ease(y - top)];
  const [a, b, c, d] = [hash(left, top), hash(left + 1, top), hash(left, top + 1), hash(left + 1, top + 1)];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** `across`: -1 to 1 over the brush's width. */
export const laneOf = (across: number, lanes: number): number => clamp(Math.floor(((across + 1) / 2) * lanes), 0, lanes - 1);

/** `along`: how far the brush has gone, in turns of the logo. `isShaded`: on the stroke's dark lower edge. */
export function toneOf(lane: number, along: number, isShaded: boolean): Tone {
  if (isShaded) return EDGE;
  const wet = hash(lane, 21) * 0.65 + noise(lane * 3.7, along * 3) * 0.35;
  return wet > 0.58 ? 0 : wet > 0.34 ? 1 : 2;
}

/** The part of the width that lies in the stroke's own shadow. */
export const SHADED_FROM = 0.72;

/** Paint runs out along the bristles: each goes on for a while, then breaks into runs that get shorter while the gaps
    between them grow. `past`: pixels since the paint began to run out, of the `length` it takes to be gone. */
export function hasRunDry(bristle: number, past: number, length: number): boolean {
  const end = length * (0.55 + 0.45 * hash(bristle, 43));
  let at = length * (0.04 + 0.44 * hash(bristle, 41));
  for (let piece = 0; past >= at; piece += 1) {
    at += 1 + Math.round((at / length) * 5 * hash(bristle, 60 + piece));
    if (past < at || at > end) return true;
    at += Math.max(1, Math.round((end - at) * (0.35 + 0.4 * hash(bristle, 80 + piece))));
  }
  return false;
}

const placeOf = (x: number, y: number): string => `${x},${y}`;

/** A gap closed in on all sides is a hole when it is no larger than this. */
const LARGEST_HOLE = 6;

/** The unpainted places joined to this one, or none if they are more than a hole. */
function holeAt(x: number, y: number, painted: ReadonlyMap<string, Dab>): readonly (readonly [number, number])[] {
  const places: [number, number][] = [[x, y]];
  const seen = new Set([placeOf(x, y)]);
  for (const [atX, atY] of places) {
    for (const [dx, dy] of NEIGHBOURS) {
      const place = placeOf(atX + dx, atY + dy);
      if (painted.has(place) || seen.has(place)) continue;
      seen.add(place);
      places.push([atX + dx, atY + dy]);
    }
    if (places.length > LARGEST_HOLE) return [];
  }
  return places;
}

/** No holes in solid paint, and no loose pixel hanging on to another by a corner. */
export function tidied(dabs: readonly Dab[]): Dab[] {
  const painted = new Map(dabs.map((dab) => [placeOf(dab.x, dab.y), dab]));
  const touches = ({ x, y }: Dab, places: typeof NEIGHBOURS | typeof CORNERS) => places.some(([dx, dy]) => painted.has(placeOf(x + dx, y + dy)));
  for (const dab of dabs) {
    if (painted.has(placeOf(dab.x + 1, dab.y))) continue;
    for (const [x, y] of holeAt(dab.x + 1, dab.y, painted)) painted.set(placeOf(x, y), { ...dab, x, y });
  }
  for (const dab of painted.values()) {
    if (!touches(dab, NEIGHBOURS) && touches(dab, CORNERS)) painted.delete(placeOf(dab.x, dab.y));
  }
  return [...painted.values()];
}

/** Bristles don't land together: each lane is a little behind or ahead. */
export const arrival = (along: number, lane: number): number => clamp(along * 0.86 + hash(lane + 3, 9) * 0.14, 0, 1);
