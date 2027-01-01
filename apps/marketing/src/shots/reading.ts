/** A new thread is told to read two finished ones and to start a third. It plays by itself until somebody presses something. */
import { html } from "../html";
import { agentMark, type AgentId } from "../icons";
import type { Demo, Running } from "./demo";
import album from "./reading.json";
import { type Press, shot } from "./shot";

const STEPS = ["ask", "ask-both", "written", "sent"] as const;
type Step = (typeof STEPS)[number];
type Other = "lid" | "api" | "started";

export interface ReadingState {
  readonly step: Step;
  /** Another thread than the one that reads, when it is open. */
  readonly other: Other | null;
}

const OTHERS: Readonly<Record<Other, readonly [title: string, agent: AgentId, says: string, alt: string]>> = {
  lid: ["Design the lid", "claude", "Done", "The thread Design the lid. Claude Code explains the three things a lid can do, in a table."],
  api: ["Kettle API", "codex", "Done", "The thread Kettle API. Codex explains the one address a page needs to talk to the kettle."],
  started: ["Build the settings page", "codex", "Started just now", "The new thread, Build the settings page. It begins with a brief from the first thread, and Codex is testing the page."],
};

const ALTS: Readonly<Record<Step, string>> = {
  ask: "A new thread in oren with Read @ typed in it. A menu under it lists the other threads: Design the lid, Kettle API and more.",
  "ask-both": "Design the lid is in the message now, and the menu is open again for the second thread.",
  written: "The whole message: Read Design the lid and Kettle API and start a thread that builds the settings page from both.",
  sent: "Claude Code read both threads, says how they fit together, and started a new thread on Codex called Build the settings page.",
};

/** The next step, and what is pressed in the picture to get there. */
const NEXT: Readonly<Partial<Record<Step, readonly [spot: string, label: string]>>> = {
  ask: ["lid", "Pick Design the lid"],
  "ask-both": ["api", "Pick Kettle API"],
  written: ["send", "Send the message"],
};
const STEP_MS = 1900;

const openOther = (id: Other): Press => ({ label: `Open ${OTHERS[id][0]}`, does: `open:${id}` });

function pressesOf({ step, other }: ReadingState): Readonly<Record<string, Press>> {
  if (other) return { back: { label: "Back to Settings for the teapot", does: "back" } };
  const next = NEXT[step];
  if (next) return { [next[0]]: { label: next[1], does: "next" } };
  return { lid: openOther("lid"), api: openOther("api"), started: openOther("started") };
}

function picture(state: ReadingState): string {
  const { step, other } = state;
  return shot({ section: "reading", album, name: other ?? step, alt: other ? OTHERS[other][3] : ALTS[step], presses: pressesOf(state) });
}

/** Named beside their strokes. Each is a thread like any other, so it opens. */
const strokeName = (id: Other, openId: Other | null): string => {
  const [title, agent, says] = OTHERS[id];
  return html`<button type="button" class="stroke-name is-${id}" data-key="${id}" data-do="${id === openId ? "back" : `open:${id}`}" aria-pressed="${String(id === openId)}">${agentMark(agent)}<b>${title}</b><span>${says}</span></button>`;
};

const names = ({ step, other }: ReadingState): string => html`${strokeName("lid", other)}${strokeName("api", other)}${step === "sent" && strokeName("started", other)}`;

function goOn(running: Running<ReadingState>): void {
  const next = STEPS[STEPS.indexOf(running.state.step) + 1];
  if (next) running.set({ step: next });
}

function playOn(running: Running<ReadingState>): void {
  running.after(STEP_MS, () => {
    goOn(running);
    if (running.state.step !== "sent") playOn(running);
  });
}

export const readingDemo: Demo<ReadingState> = {
  name: "reading",
  initial: { step: "ask", other: null },
  view: (state) => ({ shot: picture(state), side: names(state) }),
  begin: playOn,
  act(running, action, value) {
    running.stop();
    if (action === "next") goOn(running);
    if (action === "back") running.set({ other: null });
    if (action === "open") running.set({ other: value as Other });
  },
};
