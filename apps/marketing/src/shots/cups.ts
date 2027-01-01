/** A mini app that counts cups of tea. Ask for a chart, and the count is still there. */
import { html } from "../html";
import album from "./cups.json";
import type { Demo } from "./demo";
import { type Press, shot } from "./shot";

interface CupsState {
  readonly cups: number;
  readonly hasWeek: boolean;
}

const GOAL = 6;

function picture({ cups, hasWeek }: CupsState): string {
  const cupPresses = Array.from({ length: GOAL }, (_, index): [string, Press] => [String(index + 1), { label: `${index + 1} ${index === 0 ? "cup" : "cups"}`, does: `cups:${index + 1}`, isPressed: index + 1 === cups }]);
  return shot({
    section: "cups", album, name: `${hasWeek ? "week" : "day"}-${cups}`,
    alt: `A small app called Cups, open beside the thread that made it. It says ${cups} of ${GOAL} cups today${hasWeek ? ", with a chart of the week under it" : ""}.`,
    presses: { ...Object.fromEntries(cupPresses), ...(!hasWeek && { send: { label: "Send: Can it show the whole week?", does: "week" } }) },
  });
}

export const cupsDemo: Demo<CupsState> = {
  name: "cups",
  initial: { cups: 2, hasWeek: false },
  view: (state) => ({ shot: picture(state), side: state.hasWeek ? "" : html`<button type="button" class="again" data-do="week">Ask it for the whole week</button>` }),
  act(running, action, value) {
    if (action === "cups") running.set({ cups: Number(value) });
    if (action === "week") running.set({ hasWeek: true });
  },
};
