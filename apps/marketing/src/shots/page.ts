/** An answer that is a small page. Its buttons answer the agent. */
import { html } from "../html";
import type { Demo } from "./demo";
import album from "./page.json";
import { shot } from "./shot";

interface PageState {
  /** Which of the page's buttons was pressed. */
  readonly picked: number | null;
}

const BUTTONS = ["Keep the glaze between builds", "Check types on the side", "Both"] as const;

const picture = ({ picked }: PageState): string =>
  picked === null
    ? shot({
        section: "page", album, name: "asked",
        alt: "Asked why the build takes four minutes, Claude Code answers with a bar chart of its steps and three buttons under it.",
        presses: Object.fromEntries(BUTTONS.map((label, index) => [String(index), { label, does: `pick:${index}` }])),
      })
    : shot({ section: "page", album, name: `picked-${picked}`, alt: `The button's words, ${BUTTONS[picked]}, went to Claude Code as a message. It did it, and says how long the build takes now.` });

export const pageDemo: Demo<PageState> = {
  name: "page",
  initial: { picked: null },
  view: (state) => ({ shot: picture(state), side: state.picked === null ? "" : html`<button type="button" class="again" data-do="again">Try another button</button>` }),
  act(running, action, value) {
    if (action === "pick") running.set({ picked: Number(value) });
    if (action === "again") running.set({ picked: null });
  },
};
