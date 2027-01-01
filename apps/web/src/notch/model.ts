/** What is open in the notch, and why: the threads' state, and what the person did with the pointer and the keys. */
import type { AskingThread, FinishedThread, NotchState, Summons } from "./bridge";

export type View =
  | { readonly kind: "closed" }
  | { readonly kind: "ask"; readonly thread: AskingThread; readonly waiting: number }
  | { readonly kind: "done"; readonly thread: FinishedThread }
  | { readonly kind: "list" }
  | { readonly kind: "drop" }
  | { readonly kind: "new" };

export interface Model {
  readonly state: NotchState;
  /** Opened on purpose: it stays until it is closed on purpose. */
  readonly summoned: Summons | null;
  readonly isHovered: boolean;
  readonly isTyping: boolean;
  /** In the list, a reply or a commit message: it stays until that is sent or given up. */
  readonly isWriting: boolean;
  readonly isDraggedOver: boolean;
  /** The paths of files dropped on it, for the message they go with. */
  readonly files: readonly string[];
  /** The thread the files and the message go to; null for a new job. */
  readonly sendTo: string | null;
  /** What is on the clipboard goes with the message. */
  readonly withCopied: boolean;
  /** The thread whose card the person picked from the list. */
  readonly picked: string | null;
  /** Questions put off with Later, by prompt id. They stay in the list. */
  readonly postponed: ReadonlySet<string>;
  /** Endings whose card has been and gone. They stay in the list too. */
  readonly passed: ReadonlySet<string>;
}

export type Action =
  | { readonly type: "state"; readonly state: NotchState }
  | { readonly type: "summon"; readonly what: Summons }
  | { readonly type: "hover"; readonly on: boolean }
  /** The keyboard is the notch's. */
  | { readonly type: "typing"; readonly on: boolean }
  | { readonly type: "writing"; readonly on: boolean }
  | { readonly type: "drag"; readonly on: boolean }
  | { readonly type: "drop"; readonly files: readonly string[]; readonly sendTo: string | null }
  | { readonly type: "copied"; readonly on: boolean }
  | { readonly type: "pick"; readonly sessionId: string }
  | { readonly type: "later"; readonly promptId: string }
  | { readonly type: "pass"; readonly thread: FinishedThread }
  | { readonly type: "close" };

/** One ending of one thread: the same thread may end again. */
export const endingOf = ({ id, endedAt }: Pick<FinishedThread, "id" | "endedAt">): string => `${id}:${endedAt}`;

export const firstModel = (state: NotchState): Model => ({
  state,
  summoned: null,
  isHovered: false,
  isTyping: false,
  isWriting: false,
  isDraggedOver: false,
  files: [],
  sendTo: null,
  withCopied: false,
  picked: null,
  postponed: new Set(),
  passed: new Set(),
});

const closed = { summoned: null, isHovered: false, isWriting: false, isDraggedOver: false, files: [], sendTo: null, withCopied: false, picked: null } as const;

export function reduce(model: Model, action: Action): Model {
  switch (action.type) {
    case "state":
      return withState(model, action.state);
    case "summon":
      // The shortcut a second time: with what you copied.
      if (action.what === "new" && model.summoned === "new") return { ...model, withCopied: !model.withCopied };
      return { ...model, ...closed, summoned: model.summoned === action.what ? null : action.what };
    case "hover":
      // A card opened from the list goes with the pointer as the list does, but not from under somebody's typing.
      return { ...model, isHovered: action.on, picked: action.on || model.isTyping ? model.picked : null };
    case "typing":
      return { ...model, isTyping: action.on };
    case "writing":
      return { ...model, isWriting: action.on };
    case "drag":
      return { ...model, isDraggedOver: action.on };
    case "drop":
      return { ...model, ...closed, summoned: "new", files: action.files, sendTo: action.sendTo };
    case "copied":
      return { ...model, withCopied: action.on };
    case "pick":
      return { ...model, picked: action.sessionId };
    case "later":
      // The pointer is on it still, and would open the list in its place.
      return { ...model, ...closed, postponed: new Set([...model.postponed, action.promptId]) };
    case "pass":
      return { ...model, ...closed, passed: new Set([...model.passed, endingOf(action.thread)]) };
    case "close": {
      // All of it: another card coming up in its place is not what closing it asked for. The list has them still.
      const { asking, finished } = model.state;
      return {
        ...model,
        ...closed,
        postponed: new Set([...model.postponed, ...asking.map(({ prompt }) => prompt.id)]),
        passed: new Set([...model.passed, ...finished.map(endingOf)]),
      };
    }
  }
}

/** What ends while cards may not open is not brought up once they may: it is in the list. */
function withState(model: Model, state: NotchState): Model {
  const endings = state.finished.map(endingOf);
  const passed = endings.filter((ending) => !state.mayOpen || model.passed.has(ending));
  const asked = new Set(state.asking.map(({ prompt }) => prompt.id));
  const before = viewOf(model);
  const next = { ...model, state, passed: new Set(passed), postponed: new Set([...model.postponed].filter((id) => asked.has(id))) };
  // Its card was answered, here or in oren: the pointer on it did not ask for the list.
  const isAnswered = (before.kind === "ask" || before.kind === "done") && viewOf(next).kind === "list" && model.summoned === null;
  return isAnswered ? { ...next, isHovered: false, picked: null } : next;
}

export function viewOf({ state, summoned, isHovered, isWriting, isDraggedOver, picked, postponed, passed }: Model): View {
  const waiting = state.asking.length;
  if (isDraggedOver) return { kind: "drop" };
  if (summoned === "new") return { kind: "new" };
  if (isWriting) return { kind: "list" };
  const asker = state.asking.find(({ id }) => id === picked);
  if (asker) return { kind: "ask", thread: asker, waiting };
  const ended = state.finished.find(({ id }) => id === picked);
  if (ended) return { kind: "done", thread: ended };
  if (summoned === "list") return { kind: "list" };
  if (state.mayOpen) {
    const oldest = state.asking.find(({ prompt }) => !postponed.has(prompt.id));
    if (oldest) return { kind: "ask", thread: oldest, waiting };
    const latest = state.finished.find((thread) => !passed.has(endingOf(thread)));
    if (latest) return { kind: "done", thread: latest };
  }
  return { kind: isHovered ? "list" : "closed" };
}

/** What the closed notch says, the most pressing first. */
export interface Headline {
  readonly tone: "asks" | "failed" | "done" | "working" | "today" | "idle";
  readonly text: string;
  /** The agents it is about, each once. */
  readonly agents: readonly string[];
  /** In the agents' place while none is at work. */
  readonly count?: string;
}

const agentsOf = (threads: readonly { readonly agentId: string }[]): string[] => [...new Set(threads.map(({ agentId }) => agentId))];

export function headlineOf({ asking, working, finished, today }: NotchState): Headline {
  const everyone = agentsOf([...asking, ...working, ...finished]);
  if (asking.length) return { tone: "asks", text: asking.length === 1 ? "asks you" : `${asking.length} ask you`, agents: everyone };
  const failed = finished.filter(({ failed }) => failed).length;
  if (failed) return { tone: "failed", text: `${failed} stopped`, agents: everyone };
  if (working.length) return { tone: "working", text: `${working.length} working`, agents: agentsOf(working) };
  if (finished.length) return { tone: "done", text: `${finished.length} done`, agents: everyone };
  if (today) return { tone: "today", text: "today", agents: [], count: `${today} done` };
  return { tone: "idle", text: "", agents: [] };
}
