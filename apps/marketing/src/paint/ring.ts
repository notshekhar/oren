/** The logo's o: one turn of the brush. */
import { arrival, type Dab, hash, hasRunDry, laneOf, type Painting, SHADED_FROM, threshold, tidied, toneOf } from "./brush";

const START_DEGREES = -108;
const SWEEP_DEGREES = 335;
const RADIUS = 0.74;
/** Half the brush's width, where it sets down and where it lifts. */
const HEAD = 0.28;
const TAIL = 0.2;
const RUNS_OUT_AT = 0.84;
/** A large ring has the room to run out slowly. */
const LARGE_RUNS_OUT_AT = 0.8;
/** Where the last loose pixel of a large ring may be. Further on, the opening would fill up. */
const GONE_AT = 0.97;

/** A place on the brush's way: how far along, how far across, and how far from the middle. */
interface Place {
  readonly x: number;
  readonly y: number;
  readonly along: number;
  readonly lane: number;
  readonly distance: number;
}

/** At the logo's own size there is only room for the logo's own dither. */
function isGoneInLogo({ x, y, along, lane }: Place): boolean {
  const laneEnd = Math.max(1 - 0.13 * hash(lane + 11, 5), RUNS_OUT_AT + 0.03);
  return along > laneEnd || (along - RUNS_OUT_AT) / (laneEnd - RUNS_OUT_AT) > 0.12 + threshold(x, y) * 0.95;
}

/** Some bristles are one pixel wide, some two. */
const bristleAt = (distance: number): number => Math.floor(distance * 0.65);

function isGoneInLarge({ along, distance }: Place): boolean {
  const pixels = (part: number) => part * ((SWEEP_DEGREES * Math.PI) / 180) * distance;
  return along > LARGE_RUNS_OUT_AT && hasRunDry(bristleAt(distance), pixels(along - LARGE_RUNS_OUT_AT), pixels(GONE_AT - LARGE_RUNS_OUT_AT));
}

/** How one size of ring differs from another. */
interface Look {
  readonly lanes: number;
  readonly isGone: (place: Place) => boolean;
  readonly isShaded: (across: number, lane: number) => boolean;
}

function dabAt(x: number, y: number, size: number, { lanes, isGone, isShaded }: Look): Dab | null {
  const middle = size / 2;
  const [dx, dy] = [x + 0.5 - middle, y + 0.5 - middle];
  const degrees = (Math.atan2(dy, dx) * 180) / Math.PI;
  const along = ((((degrees - START_DEGREES) % 360) + 360) % 360) / SWEEP_DEGREES;
  const distance = Math.hypot(dx, dy);
  const across = (distance - (RADIUS - 0.03 * along) * middle) / ((HEAD + (TAIL - HEAD) * along) * middle);
  if (Math.abs(across) > 1 || along > 1) return null;
  const lane = laneOf(across, lanes);
  if (isGone({ x, y, along, lane, distance })) return null;
  return { part: "ring", x, y, tone: toneOf(lane, along, isShaded(across, lane) && dx + dy > 0), at: arrival(along, lane) };
}

const paintedIn = (size: number, look: Look): Dab[] =>
  Array.from({ length: size * size }, (_, index) => dabAt(index % size, Math.floor(index / size), size, look)).filter((dab) => dab !== null);

/** The logo has no single pixels sticking out of its round edge. */
function withoutNubs(dabs: readonly Dab[]): Dab[] {
  const painted = new Set(dabs.map(({ x, y }) => `${x},${y}`));
  const neighbours = ({ x, y }: Dab) => [`${x - 1},${y}`, `${x + 1},${y}`, `${x},${y - 1}`, `${x},${y + 1}`].filter((place) => painted.has(place)).length;
  return dabs.filter((dab) => neighbours(dab) !== 1);
}

const LOGO_SIZE = 22;
export const logo: Painting = { width: LOGO_SIZE, height: LOGO_SIZE, dabs: withoutNubs(paintedIn(LOGO_SIZE, { lanes: 4, isGone: isGoneInLogo, isShaded: (across) => across > SHADED_FROM })) };

/** The same o in finer pixels, with a tail that runs dry. `margin`: room around it for pixels that are pushed. */
export function largeRing(size: number, lanes: number, margin: number): Painting {
  const look: Look = { lanes, isGone: isGoneInLarge, isShaded: (_, lane) => lane === lanes - 1 };
  const whole = size + margin * 2;
  return { width: whole, height: whole, dabs: tidied(paintedIn(size, look)).map((dab) => ({ ...dab, x: dab.x + margin, y: dab.y + margin })) };
}
