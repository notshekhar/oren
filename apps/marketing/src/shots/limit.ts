/** Claude hits its limit halfway through a sentence, and the visitor picks who goes on. */
import { html } from "../html";
import { agentMark, agentName, type AgentId } from "../icons";
import type { Demo, Running } from "./demo";
import album from "./limit.json";
import { type Press, shot } from "./shot";

/** Who can carry on, and the model that is picked for it. */
const SUCCESSORS = {
  codex: "6.1 Sol",
  opencode: "Big Pickle",
  antigravity: "Gemini Helium",
  grok: "Grok 4.7",
  loop: "Grok 4.7",
} as const satisfies Partial<Record<AgentId, string>>;
type Successor = keyof typeof SUCCESSORS;

export interface LimitState {
  readonly step: "limit" | "picking" | "written" | "sent";
  /** Whose models the open picker lists, and then who was picked. */
  readonly agent: "claude" | Successor;
  /** How many times somebody has taken over. */
  readonly rounds: number;
}

const SENDS_AFTER_MS = 1400;
const isSuccessor = (agent: string): agent is Successor => agent in SUCCESSORS;

const PICTURES: Readonly<Record<LimitState["step"], (agent: string) => readonly [name: string, alt: string]>> = {
  limit: () => ["limit", "A thread in oren. Claude Code stopped in the middle of a sentence, and a line says its usage limit is reached and resets at 5:54 PM."],
  picking: (agent) => [`pick-${agent}`, "The same thread with the model picker open: a column of agent logos, and the models of the one that is picked."],
  written: (agent) => [`typed-${agent}`, "Another agent is picked, and a message to it is written in the same thread."],
  sent: (agent) => [`after-${agent}`, "The other agent finished the job in the same thread. A line in the chat says the conversation was handed over from Claude Code."],
};

const railPresses = (picked: string): Readonly<Record<string, Press>> =>
  Object.fromEntries((["claude", ...Object.keys(SUCCESSORS)] as readonly AgentId[]).map((agent) => [agent, { label: `Show ${agentName(agent)}'s models`, does: `rail:${agent}`, isPressed: agent === picked }]));

function pressesOf({ step, agent }: LimitState): Readonly<Record<string, Press>> {
  if (step === "limit") return { open: { label: "Pick another agent", does: "open" } };
  if (step === "written") return { send: { label: "Send the message", does: "send" } };
  if (step === "sent") return {};
  return { ...railPresses(agent), close: { label: "Close the picker", does: "close" }, ...(isSuccessor(agent) && { model: { label: `Pick ${SUCCESSORS[agent]}`, does: "model" } }) };
}

/** Beside the window, where the paint goes on: who has the thread now. */
function nextHolder({ step, agent }: LimitState): string {
  if (step === "limit" || step === "picking") return "<b>Who picks it up?</b><span>Pick a logo, then a model</span>";
  return html`${agentMark(agent)}<b>${agentName(agent)}</b><span>${step === "sent" ? html`Carried on. <button type="button" class="again" data-do="again">Ask another</button>` : "Has it now"}</span>`;
}

function picture(state: LimitState): string {
  const [name, alt] = PICTURES[state.step](state.agent);
  return shot({ section: "limit", album, name, alt, presses: pressesOf(state) });
}

function send(running: Running<LimitState>): void {
  running.stop();
  running.set({ step: "sent", rounds: running.state.rounds + 1 });
}

export const limitDemo: Demo<LimitState> = {
  name: "limit",
  initial: { step: "picking", agent: "claude", rounds: 0 },
  view: (state) => ({ shot: picture(state), side: nextHolder(state) }),
  act(running, action, value) {
    if (action === "open" || action === "again") running.set({ step: "picking", agent: "claude" });
    if (action === "close") running.set({ step: "limit" });
    if (action === "rail" && (value === "claude" || isSuccessor(value))) running.set({ agent: value });
    if (action === "send") send(running);
    if (action === "model") {
      running.set({ step: "written" });
      running.after(SENDS_AFTER_MS, () => send(running));
    }
  },
};
