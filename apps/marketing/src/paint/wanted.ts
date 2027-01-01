/** What of a painting is to be seen, for what the windows beside it show. A part whose number changes is painted anew. */
import type { LimitState } from "../shots/limit";
import type { ListState } from "../shots/list";
import type { MachinesState } from "../shots/machines";
import type { ReadingState } from "../shots/reading";
import { isDone, type SplittingState } from "../shots/splitting";
import { HELPER_LANES } from "./paintings";

export type Wanted = Readonly<Record<string, number>>;

export const wholeRing: Wanted = { ring: 1 };

export const limitPaint = ({ step, rounds }: LimitState): Wanted => ({ here: 1, ...(step === "sent" && { next: rounds }) });

/** Each of the two goes on into the window once it is in the message. */
export function gatherPaint({ step }: ReadingState): Wanted {
  const hasLid = step !== "ask";
  const hasBoth = hasLid && step !== "ask-both";
  return { lid: 1, api: 1, ...(hasLid && { "read-lid": 1 }), ...(hasBoth && { "read-api": 1 }), ...(step === "sent" && { started: 1 }) };
}

export function forkPaint(state: SplittingState): Wanted {
  const out = HELPER_LANES.map((id) => [`out-${id}`, 1] as const);
  const done = HELPER_LANES.filter((id) => isDone(state, id));
  const back = done.map((id) => [`back-${id}`, 1] as const);
  return { in: 1, ...Object.fromEntries([...out, ...back]), ...(done.length === HELPER_LANES.length && { join: 1 }) };
}

export const threadPaint = ({ event }: ListState): Wanted => ({ in: 1, [event]: 1 });

/** The computer you sit at needs no paint to get to. */
export function betweenPaint({ at }: MachinesState): Wanted {
  if (at === "here") return {};
  return at === "linux" ? { reached: 1 } : { lost: 1 };
}
