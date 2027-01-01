/** Every painting on the page, by the name its place in the markup has. Those that cross the whole screen are
    measured from its middle outwards, and long enough for the widest one. */
import type { Painting } from "./brush";
import { logo, largeRing } from "./ring";
import { bend, downwards, type Stroke, strokes } from "./stroke";

/** Claude's paint runs out behind the window, and whoever is picked paints on from there. */
function limit(width: number, height: number, brush: Pick<Stroke, "thickness" | "lanes">, runsOutAt: number, gone: number): Painting {
  const middle = (along: number) => height / 2 + Math.sin(along / 11) * 1.6;
  return strokes(width, height, [
    { ...brush, middle, part: "here", from: 0, to: gone, runsOutAt },
    { ...brush, middle, part: "next", from: Math.round(width / 2), to: width },
  ]);
}

/** Which third of the brush each helper gets, from the top. */
export const HELPER_LANES = ["notes", "linux", "night"] as const;

/** Where along the way things happen, in pixels from the start. */
interface Fork {
  readonly width: number;
  /** Between two helpers' lanes. */
  readonly apart: number;
  /** The brush comes apart from here to there. */
  readonly parts: readonly [number, number];
  /** Left free for the helpers' names. */
  readonly names: readonly [number, number];
  /** The lanes come together again from here to there. */
  readonly joins: readonly [number, number];
}

const LANE = 4;

function fork({ width, apart, parts, names, joins }: Fork): Painting {
  const height = apart * 2 + LANE + 4;
  const sway = (along: number) => Math.sin(Math.max(parts[0] - along, along - joins[1], 0) / 9);
  const whole = { thickness: LANE * 3, lanes: 6, middle: (along: number) => height / 2 + sway(along) };
  const helpers = HELPER_LANES.flatMap((id, index): Stroke[] => {
    const third = { thickness: LANE, lanes: 2, firstLane: index * 2 };
    const [near, far] = [height / 2 + (index - 1) * LANE, height / 2 + (index - 1) * apart];
    return [
      { ...third, part: `out-${id}`, from: parts[0], to: names[0], joins: "start", middle: bend(near, far, ...parts) },
      { ...third, part: `back-${id}`, from: names[1], to: joins[1], joins: "end", middle: bend(far, near, ...joins) },
    ];
  });
  return strokes(width, height, [{ ...whole, part: "in", from: 0, to: parts[0], joins: "end" }, ...helpers, { ...whole, part: "join", from: joins[1], to: width, joins: "start" }]);
}

/** Two finished threads run into the one that reads them. The mirror image of the fork. */
interface Gather {
  readonly width: number;
  readonly thickness: number;
  /** From the middle to where each of the two comes from. */
  readonly apart: number;
  /** They bend towards each other from here to there, and are one after it. */
  readonly bends: readonly [number, number];
}

function gather({ width, thickness, apart, bends }: Gather): Painting {
  const height = 2 * apart + thickness + 4;
  const half = { thickness: thickness / 2, lanes: 3 };
  const strokesOf = ([id, side, firstLane]: readonly [string, number, number]): Stroke[] => {
    const middle = bend(height / 2 + side * apart, height / 2 + (side * thickness) / 4, ...bends);
    const brush = { ...half, firstLane, middle };
    return [
      { ...brush, part: id, from: 0, to: bends[0], joins: "end" },
      { ...brush, part: `read-${id}`, from: bends[0], to: width, joins: "start" },
    ];
  };
  return strokes(width, height, ([["lid", -1, 0], ["api", 1, 3]] as const).flatMap(strokesOf));
}

/** The thread it starts, on its way out. */
const started = (width: number, thickness: number): Painting =>
  strokes(width, thickness + 4, [{ part: "started", from: 0, to: width, thickness, lanes: 6, middle: (along) => thickness / 2 + 2 + Math.sin(along / 10) * 1.4 }]);

/** Where the stroke of a thread ends, by what the thread is doing. */
interface Ends {
  readonly width: number;
  readonly thickness: number;
  /** Out of sight behind the window, or as good as. */
  readonly from: number;
  readonly asking: number;
  readonly done: number;
  readonly runsOutAt: number;
}

/** A thread at work paints on and on. It stops where it asks, ends cleanly when it is done, and runs dry when it fails. */
function thread({ width, thickness, from, asking, done, runsOutAt }: Ends): Painting {
  const height = thickness + 4;
  const brush = { thickness, lanes: 5, from, joins: "start", middle: (along: number) => height / 2 + Math.sin(along / 10) * 1.4 } as const;
  return strokes(width, height, [
    { ...brush, part: "in", from: 0, to: from, joins: "end" },
    { ...brush, part: "working", to: width },
    { ...brush, part: "asking", to: asking },
    { ...brush, part: "unseen", to: done },
    { ...brush, part: "failed", to: done, runsOutAt },
  ]);
}

/** From one computer's window to another's. `lost`: the other one is off. */
function between(width: number, height: number, brush: Pick<Stroke, "thickness" | "lanes">, start: number, end: number): Painting {
  const middle = bend(start, end, width * 0.12, width * 0.88);
  return strokes(width, height, [
    { ...brush, middle, part: "reached", from: 0, to: width },
    { ...brush, middle, part: "lost", from: 0, to: Math.round(width * 0.48), runsOutAt: Math.round(width * 0.14) },
  ]);
}

export const PAINTINGS = {
  ring: largeRing(44, 7, 2),
  logo,
  "limit-across": limit(168, 22, { thickness: 15, lanes: 6 }, 95, 119),
  "limit-down": downwards(limit(64, 14, { thickness: 9, lanes: 5 }, 44, 62)),
  "gather-across": gather({ width: 100, thickness: 12, apart: 13, bends: [72, 90] }),
  "gather-down": downwards(gather({ width: 24, thickness: 12, apart: 9, bends: [6, 20] })),
  "started-across": started(131, 12),
  "started-down": downwards(started(14, 12)),
  "fork-across": fork({ width: 262, apart: 15, parts: [72, 88], names: [92, 116], joins: [118, 133] }),
  "fork-down": downwards(fork({ width: 66, apart: 13, parts: [8, 22], names: [26, 41], joins: [42, 54] })),
  "thread-across": thread({ width: 146, thickness: 10, from: 46, asking: 73, done: 97, runsOutAt: 70 }),
  "thread-below": thread({ width: 120, thickness: 7, from: 6, asking: 13, done: 32, runsOutAt: 12 }),
  "between-across": between(26, 30, { thickness: 8, lanes: 4 }, 7, 21),
  "between-down": downwards(between(24, 24, { thickness: 7, lanes: 4 }, 7, 16)),
} as const satisfies Record<string, Painting>;

export type PaintingName = keyof typeof PAINTINGS;
