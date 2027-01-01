/** What a scripted agent does in a turn, one step after the other. Edits and writes really happen in the teapot folder. */
export type Step =
  | { readonly say: string }
  /** The same, a word at a time, for a film of it. */
  | { readonly tells: string }
  | { readonly think: string }
  /** Nothing to see for so many milliseconds. */
  | { readonly waits: number }
  | { readonly read: string }
  | { readonly search: string; readonly finds: string }
  | { readonly run: string; readonly prints: string }
  | { readonly edit: string; readonly from: string; readonly to: string }
  | { readonly write: string; readonly text: string }
  /** A command it may not run before you said yes. */
  | { readonly mayI: string }
  /** A question with a few answers to pick from, each with a line about it. */
  | { readonly ask: string; readonly choices: readonly (readonly [answer: string, about: string])[] }
  /** One of oren's own tools, really called. */
  | { readonly oren: string; readonly with: Readonly<Record<string, unknown>> }
  /** New files for the one mini app there is. */
  | { readonly changesApp: Readonly<Record<string, string>> }
  /** Something done in the one mini app there is, on the day it is. */
  | { readonly usesApp: string; readonly today: Readonly<Record<string, unknown>> }
  /** The plan is used up, for so many minutes. */
  | { readonly hitsLimitFor: number }
  | { readonly fails: string }
  /** The last call of a turn that is still going when the picture is taken. */
  | { readonly busyWith: string };

export interface Turn {
  readonly you: string;
  readonly steps: readonly Step[];
}

export interface Thread {
  readonly id: string;
  readonly title: string;
  /** The agent it runs on; the ones before it, for the row's logos. */
  readonly agent: AgentId;
  readonly before?: readonly AgentId[];
  readonly model: string;
  readonly options?: Readonly<Record<string, string>>;
  /** Minutes since you last wrote in it. */
  readonly minutesAgo: number;
  /** Finished turns. */
  readonly turns?: readonly Turn[];
  /** Played last, with another thread on screen: it is still running, asks, or ends unread. */
  readonly live?: Turn;
  /** Its answers to what nobody typed: the news from its subthreads. And theirs, to the brief it gives them. */
  readonly answers?: readonly Turn[];
}

export type AgentId = "claude-code" | "codex-cli" | "opencode" | "antigravity-acp" | "grok-build" | "loop";

const DAY = 24 * 60;
export const days = (count: number): number => count * DAY;
