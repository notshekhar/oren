/** What the person starts or says from the notch: a new job, a reply, an answer, and a job handed to another agent. */
import type { AgentRow } from "../loop/agents";
import { baseName } from "../lib/filePaths";
import { agentOptionOf, thinkingLevelOf } from "../loop/handlers/pickedOptions";
import type { Prompt, PromptAnswer } from "../loop/prompts";
import { call, type FinishedThread } from "./bridge";
import { agentOf, type CatalogRow, type Choices, type Model, modelsFrom } from "./modelChoice";

/** A `session.list` row, as much of it as this reads. */
interface ThreadRow {
  readonly cwd: string;
  readonly model: string;
  readonly lastModel?: string;
  readonly choices?: Choices;
  readonly btw?: unknown;
  readonly threadKind?: string;
}

export interface Project {
  readonly cwd: string;
  readonly name: string;
}

export interface Agent {
  readonly id: string;
  readonly name: string;
}

/** Where a new job can go, the most recent of each first. */
export interface Places {
  readonly projects: readonly Project[];
  readonly agents: readonly Agent[];
  /** What each agent was last used with. */
  readonly choices: ReadonlyMap<string, Choices>;
}

/** Enough to find the projects somebody works on at the moment. */
const THREADS_READ = 60;
const MOST_PROJECTS = 12;
const CANNOT_WORK: ReadonlySet<string> = new Set(["signed-out", "error", "off"]);

export async function readPlaces(): Promise<Places> {
  const [threads, rows] = await Promise.all([
    call<readonly ThreadRow[]>("session.list", { limit: THREADS_READ, order: "prompt" }),
    call<readonly AgentRow[]>("agents.list"),
  ]);
  const own = threads.filter(({ threadKind, btw }) => threadKind !== "subagent" && btw === undefined);
  const choices = new Map<string, Choices>();
  for (const thread of own) {
    const used = thread.choices ?? { model: thread.lastModel ?? thread.model, options: [] };
    if (!choices.has(agentOf(used.model))) choices.set(agentOf(used.model), used);
  }
  const usable = rows.filter(({ enabled, state }) => enabled && !CANNOT_WORK.has(state)).map(({ id, name }) => ({ id, name }));
  const order = [...choices.keys()];
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return {
    projects: [...new Set(own.map(({ cwd }) => cwd))].slice(0, MOST_PROJECTS).map((cwd) => ({ cwd, name: baseName(cwd) })),
    agents: usable.toSorted((a, b) => rank(a.id) - rank(b.id)),
    choices,
  };
}

/** Apart from the places: an agent that never ran has to be asked, which can take seconds. */
export async function readModels(): Promise<readonly Model[]> {
  return modelsFrom(await call<readonly CatalogRow[]>("catalog.list"));
}

/** The agents that can take over from this one, those in use first. */
export function othersThan(places: Places, agentId: string): readonly Agent[] {
  return places.agents.filter(({ id }) => id !== agentId);
}

/** What the agent was last used with. */
export const choicesFor = ({ choices }: Places, agentId: string): Choices => choices.get(agentId) ?? { model: `${agentId}/default`, options: [] };

/** Sends with these choices, and leaves them on the thread for its next message. */
async function sendWith(sessionId: string, input: string, { model, options }: Choices): Promise<void> {
  await call("session.setChoices", { sessionId, model, options });
  const fast = options.find(({ id }) => id === "fastMode")?.value;
  await call("session.send", {
    sessionId,
    input,
    model,
    thinking: thinkingLevelOf(options),
    agent: agentOptionOf(options),
    ...(typeof fast === "boolean" ? { fast } : {}),
  });
}

export async function startJob(project: Project, choices: Choices, input: string): Promise<void> {
  const { sessionId } = await call<{ sessionId: string }>("session.create", { model: choices.model, cwd: project.cwd });
  await sendWith(sessionId, input, choices);
}

/** On what the thread is on already. */
export async function reply(sessionId: string, input: string): Promise<void> {
  await call("session.send", { sessionId, input });
}

/** The next agent reads the thread so far by itself (core/handoff.ts). */
export function carryOn(places: Places, thread: FinishedThread, from: string, to: Agent): Promise<void> {
  return sendWith(thread.id, `${from} reached its usage limit. Carry on from where it stopped.`, choicesFor(places, to.id));
}

export async function resumeAtReset(sessionId: string): Promise<void> {
  await call("limit.autoResume", { sessionId, autoResume: true });
}

export async function answer({ id }: Prompt, value: PromptAnswer): Promise<void> {
  await call("session.respond", { promptId: id, ...value });
}

/** The person's words, then what goes with them. */
export function messageOf(words: string, files: readonly string[], copied: string | null): string {
  return [
    words.trim(),
    ...(copied ? [`What I copied:\n\n${copied.replace(/^/gm, "> ")}`] : []),
    ...(files.length ? [`Files:\n${files.map((path) => `- ${path}`).join("\n")}`] : []),
  ].join("\n\n");
}
