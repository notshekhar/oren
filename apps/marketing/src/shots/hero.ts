/** The first screen: the whole window, whose threads you can open. */
import { html } from "../html";
import { agentMark, agentName, type AgentId } from "../icons";
import type { Demo } from "./demo";
import album from "./hero.json";
import { type Press, shot } from "./shot";

type ThreadId = "ship" | "boil" | "coffee" | "drift" | "brown" | "steep" | "leaves" | "cosy";

interface HeroState {
  readonly openId: ThreadId;
  /** The coffee thread's answer is news until you open it. */
  readonly hasReadCoffee: boolean;
}

/** Each thread, and what its picture shows. */
const THREADS: Readonly<Record<ThreadId, readonly [title: string, shows: string]>> = {
  ship: ["Ship teapot 2.0", "Claude Code fixed the double whistle, wrote the changelog and is building version 2.0.0"],
  boil: ["Measure the boil curve", "Codex is running a measurement"],
  coffee: ["Return 418 for coffee", "Claude Code made the coffee route answer 418, I'm a teapot"],
  drift: ["Timer runs late after sleep", "OpenCode asks if it may run a command, with the answers Allow once, Always allow and Reject"],
  brown: ["Find a nicer brown", "Antigravity compared three browns in a table and changed one line of CSS"],
  steep: ["Rename duration to steep", "Codex renamed a field and noted it in the readme"],
  leaves: ["Read the tea leaves", "Grok Build read a month of logs and says when people ask for coffee"],
  cosy: ["Dark mode, also known as a cosy", "loop added a dark mode and checked its contrast"],
};
const threads = Object.entries(THREADS) as readonly (readonly [ThreadId, readonly [string, string]])[];

/** The row of marks under the words: each opens a thread of that agent. */
const THREAD_OF: readonly (readonly [AgentId, ThreadId])[] = [
  ["claude", "ship"], ["codex", "steep"], ["opencode", "drift"], ["antigravity", "brown"], ["grok", "leaves"], ["loop", "cosy"],
];

const agentPicker = (openId: ThreadId): string => html`${THREAD_OF.map(([agent, id]) => html`<button type="button" data-do="open:${id}" aria-pressed="${String(id === openId)}" aria-label="${agentName(agent)}">${agentMark(agent)}<span aria-hidden="true">${agentName(agent)}</span></button>`)}`;

const isThread = (id: string): id is ThreadId => id in THREADS;

function picture({ openId, hasReadCoffee }: HeroState): string {
  const [title, shows] = THREADS[openId];
  const presses = threads.map(([id, [name]]): [string, Press] => [id, { label: `Open ${name}`, does: `open:${id}`, isPressed: id === openId }]);
  return shot({
    section: "hero", album, name: openId, isFirst: true,
    wideName: hasReadCoffee ? openId : `${openId}-new`,
    alt: `oren with the thread ${title} open. ${shows}. The list beside it has threads that are running, waiting for an answer and done.`,
    presses: Object.fromEntries(presses),
  });
}

export const heroDemo: Demo<HeroState> = {
  name: "hero",
  initial: { openId: "ship", hasReadCoffee: false },
  view: (state) => ({ shot: picture(state), side: agentPicker(state.openId) }),
  act(running, action, id) {
    if (action === "open" && isThread(id)) running.set({ openId: id, hasReadCoffee: running.state.hasReadCoffee || id === "coffee" });
  },
};
