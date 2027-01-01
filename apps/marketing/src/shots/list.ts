/** The list of threads: the visitor makes one work, ask, finish and fail, and no row moves. */
import { html } from "../html";
import type { Demo } from "./demo";
import album from "./list.json";
import { shot } from "./shot";

type ThreadEvent = "working" | "asking" | "unseen" | "failed";

export interface ListState {
  readonly event: ThreadEvent;
}

interface Told {
  /** What to press for it. */
  readonly verb: string;
  /** What its row says. */
  readonly row: string;
  /** What the paint beside the list says. */
  readonly paint: readonly [string, string];
}

const EVENTS: Readonly<Record<ThreadEvent, Told>> = {
  working: { verb: "work", row: "is running a test", paint: ["Working.", "The paint keeps going."] },
  asking: { verb: "ask", row: "waits for your answer", paint: ["Asking.", "It stops, until you answer."] },
  unseen: { verb: "finish", row: "is done, with a blue dot and its last words", paint: ["Done.", "A clean end."] },
  failed: { verb: "fail", row: "failed, with a red dot and the reason", paint: ["Failed.", "It ran dry."] },
};

const verbButton = (event: ThreadEvent, picked: ThreadEvent): string =>
  html`<button type="button" data-do="event:${event}" aria-pressed="${String(event === picked)}">${EVENTS[event].verb}</button>`;

function sayings({ event }: ListState): string {
  const [word, rest] = EVENTS[event].paint;
  const button = (name: ThreadEvent) => verbButton(name, event);
  return html`<p><b>${word}</b> ${rest}</p><p>Make “Stop the spout from dripping” ${button("working")}, ${button("asking")}, ${button("unseen")} or ${button("failed")}.</p>`;
}

export const listDemo: Demo<ListState> = {
  name: "list",
  initial: { event: "working" },
  view: (state) => ({
    shot: shot({ section: "list", album, name: state.event, alt: `oren's list of threads, by day. The first one, Stop the spout from dripping, ${EVENTS[state.event].row}.` }),
    side: sayings(state),
  }),
  act(running, action, value) {
    if (action === "event") running.set({ event: value as ThreadEvent });
  },
};
