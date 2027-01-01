/**
 * What the notch says of the person's threads: who asks, who works and who is
 * done. Follows core's notifications, this machine's and the others', and
 * tells the page only what changed, and not more often than it can be read.
 */
import { basename } from "node:path";

import type { Prompt } from "../core/prompts.js";
import type { UsageLimitState } from "../core/turnRecovery.js";
import type { CheckpointFileRow } from "../store/checkpoints.js";
import { doingNow } from "./doing.js";
import type { AskingThread, FinishedThread, NotchState, NotchThread, WorkingThread } from "./protocol.js";

/** A thread as `session.get` answers, as much of it as this needs. */
export interface ThreadRow {
  readonly cwd: string;
  readonly name?: string;
  readonly firstUserMessage?: string;
  readonly provider: string;
  readonly lastProvider?: string;
  readonly worktreePath?: string;
  readonly threadKind?: string;
}

export interface NotchThreadsDeps {
  /** `session.get`, `thread.state` and `checkpoint.latest`, wherever the thread runs. */
  readonly call: (method: string, params: { sessionId: string }) => Promise<unknown>;
  readonly machineName: (machineId: string) => string | undefined;
  readonly onChange: () => void;
  readonly now?: () => number;
}

export type ThreadLists = Pick<NotchState, "asking" | "working" | "finished">;

interface Notification {
  readonly method: string;
  readonly params: unknown;
  readonly machineId?: string;
}

interface StatusParams {
  readonly sessionId: string;
  readonly change?: string;
  readonly running?: boolean;
  readonly outcome?: string;
  readonly reply?: string;
}

interface EventParams {
  readonly sessionId: string;
  readonly part: { readonly type?: string; readonly data?: unknown };
}

const TITLE_LENGTH = 90;
/** More than this nobody reads here; the sidebar has them all. */
const MOST_FINISHED = 8;
/** Agents change what they do many times a second. */
const TELL_EVERY_MS = 120;
/** Their own parent thread answers for them. */
const HELPERS: ReadonlySet<string> = new Set(["subagent", "subthread"]);

export class NotchThreads {
  readonly #deps: NotchThreadsDeps;
  readonly #now: () => number;
  /** What is known of each thread that is in one of the lists. */
  readonly #about = new Map<string, NotchThread & { readonly isHelper: boolean }>();
  readonly #working = new Map<string, { startedAt: number; doing: string }>();
  readonly #asking = new Map<string, Prompt>();
  #finished: (Omit<FinishedThread, keyof NotchThread> & { readonly id: string })[] = [];
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(deps: NotchThreadsDeps) {
    this.#deps = deps;
    this.#now = deps.now ?? Date.now;
  }

  readonly tap = ({ method, params, machineId }: Notification): void => {
    if (method === "session.event") this.#event(params as EventParams, machineId);
    if (method === "session.status") this.#status(params as StatusParams, machineId);
  };

  get lists(): ThreadLists {
    return {
      asking: [...this.#asking.values()].flatMap((prompt): AskingThread[] => this.#drawn(prompt.sessionId, { prompt })),
      working: [...this.#working].flatMap(([id, work]): WorkingThread[] => (this.#about.get(id)?.isHelper ? [] : this.#drawn(id, work))),
      finished: this.#finished.flatMap(({ id, ...ending }): FinishedThread[] => this.#drawn(id, ending)),
    };
  }

  /** The person has seen how they ended. */
  forget(sessionIds: readonly string[]): void {
    const left = this.#finished.filter(({ id }) => !sessionIds.includes(id));
    if (left.length === this.#finished.length) return;
    this.#finished = left;
    this.#tell();
  }

  stop(): void {
    clearTimeout(this.#timer);
  }

  /** Empty until its title is known. */
  #drawn<T extends object>(id: string, more: T): (NotchThread & T)[] {
    const about = this.#about.get(id);
    if (!about) return [];
    const { isHelper: _, ...thread } = about;
    return [{ ...thread, ...more }];
  }

  #event({ sessionId, part }: EventParams, machineId: string | undefined): void {
    // A sign-in's prompts are shown in Settings → Agents, not in a thread.
    if (sessionId.startsWith("agent:")) return;
    if (part.type === "prompt") {
      const prompt = part.data as Prompt;
      this.#asking.set(prompt.id, { ...prompt, sessionId });
      void this.#learn(sessionId, machineId);
    } else if (part.type === "prompt-settled") {
      if (this.#asking.delete(String((part.data as { id?: unknown } | undefined)?.id))) this.#tell();
    } else {
      this.#noteWork(sessionId, doingNow(part));
    }
  }

  #noteWork(sessionId: string, doing: string | null): void {
    const work = this.#working.get(sessionId);
    if (!work || doing === null || work.doing === doing) return;
    work.doing = doing;
    this.#tell();
  }

  #status(status: StatusParams, machineId: string | undefined): void {
    const { sessionId, change, running } = status;
    if (change === "running" && running !== undefined) {
      if (running) this.#begin(sessionId, machineId);
      else this.#end(status, machineId);
    } else if (change === "deleted" || change === "archived") this.#drop(sessionId);
    else if (change === "renamed" && this.#about.has(sessionId)) void this.#learn(sessionId, machineId);
    else if (change === "state") void this.#readLimit(sessionId);
    // Said once the turn's files are saved (core/turnCheckpoints.ts).
    else if (change === "updated") void this.#readFiles(sessionId);
  }

  #begin(sessionId: string, machineId: string | undefined): void {
    this.#finished = this.#finished.filter(({ id }) => id !== sessionId);
    this.#working.set(sessionId, { startedAt: this.#now(), doing: "Starting" });
    void this.#learn(sessionId, machineId);
  }

  /** A turn the person stopped is no news. */
  #end({ sessionId, outcome, reply }: StatusParams, machineId: string | undefined): void {
    this.#working.delete(sessionId);
    this.#withdrawPrompts(sessionId);
    if (outcome && outcome !== "cancelled") void this.#finish(sessionId, { failed: outcome === "error", reply: reply ?? "" }, machineId);
    this.#tell();
  }

  /** By the time its title is known it may be at work again, with what was queued behind the turn. */
  async #finish(id: string, ending: Pick<FinishedThread, "failed" | "reply">, machineId: string | undefined): Promise<void> {
    const endedAt = this.#now();
    await this.#learn(id, machineId);
    if (this.#working.has(id) || this.#about.get(id)?.isHelper !== false) return;
    this.#finished = [{ id, endedAt, files: [], ...ending }, ...this.#finished.filter((thread) => thread.id !== id)].slice(0, MOST_FINISHED);
    this.#tell();
    if (ending.failed) await this.#readLimit(id);
    await this.#readFiles(id);
  }

  #drop(sessionId: string): void {
    this.#working.delete(sessionId);
    this.#withdrawPrompts(sessionId);
    this.#finished = this.#finished.filter(({ id }) => id !== sessionId);
    this.#tell();
  }

  #withdrawPrompts(sessionId: string): void {
    for (const [id, prompt] of this.#asking) if (prompt.sessionId === sessionId) this.#asking.delete(id);
  }

  async #learn(id: string, machineId: string | undefined): Promise<void> {
    const row = (await this.#deps.call("session.get", { sessionId: id }).catch(() => null)) as ThreadRow | null;
    if (!row) return;
    const machine = machineId === undefined ? undefined : this.#deps.machineName(machineId);
    this.#about.set(id, {
      id,
      title: (row.name ?? row.firstUserMessage ?? "New thread").replace(/\s+/g, " ").trim().slice(0, TITLE_LENGTH),
      project: basename(row.cwd.replaceAll("\\", "/")),
      agentId: row.lastProvider ?? row.provider,
      ...(machine ? { machine } : {}),
      isHelper: HELPERS.has(row.threadKind ?? ""),
    });
    this.#tell();
  }

  async #readLimit(sessionId: string): Promise<void> {
    if (!this.#hasFinished(sessionId)) return;
    const state = (await this.#deps.call("thread.state", { sessionId }).catch(() => null)) as { limit?: UsageLimitState | null } | null;
    const limit = state?.limit;
    if (limit) this.#amend(sessionId, { limit: { resetAt: limit.resetAt } });
  }

  async #readFiles(sessionId: string): Promise<void> {
    const ending = this.#finished.find(({ id }) => id === sessionId);
    if (!ending) return;
    const answer = (await this.#deps.call("checkpoint.latest", { sessionId }).catch(() => null)) as { createdAt: number; files: readonly CheckpointFileRow[] } | null;
    // One from before this turn ended says what an earlier one changed.
    if (!answer || answer.createdAt < ending.endedAt) return;
    this.#amend(sessionId, { files: answer.files.map(({ path, additions, deletions }) => ({ path, additions, deletions })) });
  }

  #hasFinished(sessionId: string): boolean {
    return this.#finished.some(({ id }) => id === sessionId);
  }

  #amend(sessionId: string, more: Partial<Pick<FinishedThread, "limit" | "files">>): void {
    this.#finished = this.#finished.map((ending) => (ending.id === sessionId ? { ...ending, ...more } : ending));
    this.#tell();
  }

  #tell(): void {
    this.#timer ??= setTimeout(() => {
      this.#timer = undefined;
      this.#deps.onChange();
      this.#forgetUnlisted();
    }, TELL_EVERY_MS);
  }

  /** A thread in no list is looked up again when it is next in one. */
  #forgetUnlisted(): void {
    const listed = new Set([...this.#working.keys(), ...[...this.#asking.values()].map(({ sessionId }) => sessionId), ...this.#finished.map(({ id }) => id)]);
    for (const id of this.#about.keys()) if (!listed.has(id)) this.#about.delete(id);
  }
}
