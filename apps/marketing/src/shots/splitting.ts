/** Three subthreads on three agents. Two of them ask something, and the visitor answers from the footer. */
import { html } from "../html";
import { agentMark, type AgentId } from "../icons";
import type { Demo } from "./demo";
import { type Press, shot } from "./shot";
import album from "./splitting.json";

export type HelperId = "notes" | "linux" | "night";
type Tone = "plain" | "cheerful" | "haiku";

export interface SplittingState {
  readonly isListOpen: boolean;
  readonly tone: Tone | null;
  /** The two that asked, in the order they were answered. */
  readonly answered: readonly HelperId[];
}

const TONES: Readonly<Record<Tone, string>> = { plain: "Plain", cheerful: "Cheerful", haiku: "As a haiku" };
const HELPERS: readonly (readonly [HelperId, AgentId, string])[] = [
  ["notes", "antigravity", "Write the release notes"],
  ["linux", "grok", "Try it on Linux"],
  ["night", "codex", "Hum at night"],
];

export const isDone = ({ answered }: SplittingState, id: HelperId): boolean => id === "night" || answered.includes(id);

/** Which picture the state is in, by who still asks. */
function nameOf({ isListOpen, tone, answered }: SplittingState): string {
  if (answered.length === 2) return answered[0] === "notes" ? "done" : "done-linux-first";
  if (answered[0] === "notes") return isListOpen ? "linux" : "linux-closed";
  const asking = answered[0] === "linux" ? "notes" : "both";
  if (!isListOpen) return `${asking}-closed`;
  return tone ? `${asking}-${tone}` : asking;
}

const ALTS = {
  asking: "A thread in oren that gave three jobs to three agents. A list over the chat shows what they ask: how the release notes should sound, and whether a command may run.",
  closed: "A thread in oren that gave three jobs to three agents. The footer says how many of them ask something.",
  done: "All three jobs are done, and each one's report is a card in the chat.",
} as const;

function altOf({ isListOpen, answered }: SplittingState): string {
  if (answered.length === 2) return ALTS.done;
  return isListOpen ? ALTS.asking : ALTS.closed;
}

const tonePress = (id: Tone, picked: Tone | null): [string, Press] => [id, { label: `Release notes: ${TONES[id]}`, does: `tone:${id}`, isPressed: id === picked }];

function pressesOf({ isListOpen, tone, answered }: SplittingState): Readonly<Record<string, Press>> {
  if (answered.length === 2) return {};
  const control: Press = { label: isListOpen ? "Close the list of threads" : "Show who asks", does: "list" };
  if (!isListOpen) return { control };
  return {
    allow: { label: "Allow the command once", does: "allow" },
    ...Object.fromEntries((Object.keys(TONES) as Tone[]).map((id) => tonePress(id, tone))),
    ...(tone && { submit: { label: "Submit", does: "submit" } }),
    control,
  };
}

/** At the end of each lane of paint: who took that part, and how it is going. */
const laneEnds = (state: SplittingState): string => html`${HELPERS.map(([id, agent, title]) => html`<p class="lane-end" data-state="${isDone(state, id) ? "done" : "asking"}">${agentMark(agent)}<b>${title}</b><span>${isDone(state, id) ? "Done" : "Asks you something"}</span></p>`)}`;

export const splittingDemo: Demo<SplittingState> = {
  name: "splitting",
  initial: { isListOpen: true, tone: null, answered: [] },
  view: (state) => ({ shot: shot({ section: "splitting", album, name: nameOf(state), alt: altOf(state), presses: pressesOf(state) }), side: laneEnds(state) }),
  act(running, action, value) {
    const { isListOpen, answered } = running.state;
    if (action === "list") running.set({ isListOpen: !isListOpen, tone: null });
    if (action === "tone") running.set({ tone: value as Tone });
    if (action === "submit") running.set({ answered: [...answered, "notes"], tone: null });
    if (action === "allow") running.set({ answered: [...answered, "linux"] });
  },
};
