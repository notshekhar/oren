/**
 * What a thread's next turn runs on: its saved pick, unless the turn names a
 * model itself. An agent's `thread_set_model` changes that pick as if the
 * person had picked it in the composer.
 */
import type { SessionRow, Store } from "../store/index.js";
import { splitModelId } from "./agentOptions.js";
import { saveThreadChoices, threadChoices, type ThreadChoices } from "./choices.js";
import type { LiveSessions } from "./live.js";
import { choicesOf, effortOf, subthreadChoice, type SubthreadChoice } from "./subthreadChoices.js";

export interface ModelPick {
  /** `haiku` on the thread's own agent, `codex-cli/gpt-5`, or a bare agent id for its default. */
  readonly model: string;
  readonly effort?: string;
}

export function setThreadModel(deps: { readonly store: Store; readonly live: LiveSessions }, sessionId: string, pick: ModelPick): void {
  const { store, live } = deps;
  const row = store.sessions.get(sessionId);
  if (!row) throw new Error(`no thread ${sessionId}`);
  if (row.kind === "subagent") throw new Error("a subagent's thread runs on what the agent that started it chose");
  const choice = subthreadChoice(store, row, pick);
  saveThreadChoices(store.sessions, sessionId, { ...withKeptOptions(threadChoices(row), choice), setByAgent: true });
  live.status(sessionId, "updated");
}

/** The new pick with the thread's other options (mode, fast mode), which only mean something on the same agent. */
function withKeptOptions(before: ThreadChoices | undefined, choice: SubthreadChoice): ThreadChoices {
  const picked = choicesOf(choice);
  if (!before || splitModelId(before.model).agentId !== splitModelId(choice.model).agentId) return picked;
  const kept = before.options.filter((option) => !picked.options.some(({ id }) => id === option.id));
  return { ...picked, options: [...picked.options, ...kept] };
}

/** What a turn is sent with: `<agent>/<model>` and an effort level. */
export interface TurnPick {
  readonly model?: string;
  readonly thinking?: string;
}

/** The turn's own pick, or the thread's saved one when it names no model (another thread's message, a goal's next step). */
export function turnPick(row: SessionRow | null | undefined, asked: TurnPick): TurnPick {
  const saved = asked.model === undefined ? threadChoices(row ?? undefined) : undefined;
  const model = asked.model ?? saved?.model;
  const thinking = asked.thinking ?? effortOf(saved);
  return { ...(model ? { model } : {}), ...(thinking ? { thinking } : {}) };
}
