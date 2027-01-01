/** What the notch says while nothing runs: how much was done today, and what nobody has committed yet. */
import type { SessionRow, SessionQuery } from "../store/index.js";
import type { UncommittedRepo } from "../workspace/git/uncommitted.js";
import { commitIn, type GitHost } from "./commit.js";

export interface NotchRestDeps {
  readonly sessions: {
    list(query: SessionQuery): SessionRow[];
    promptedSince(since: number): number;
  };
  readonly host: GitHost;
  readonly now?: () => number;
}

/** Enough to find the folders somebody works in at the moment. */
const THREADS_READ = 60;
const MOST_FOLDERS = 6;
const MOST_REPOS = 3;
/** Older changes were left on purpose, more likely than not. */
const LATELY_MS = 48 * 60 * 60 * 1000;

export class NotchRest {
  readonly #deps: NotchRestDeps;
  readonly #now: () => number;
  /** What the page was told, and may have committed. */
  #told = new Set<string>();
  #midnight: ReturnType<typeof setTimeout> | undefined;

  constructor(deps: NotchRestDeps) {
    this.#deps = deps;
    this.#now = deps.now ?? Date.now;
  }

  /** The threads the person gave something to do since midnight. */
  get today(): number {
    return this.#deps.sessions.promptedSince(new Date(this.#now()).setHours(0, 0, 0, 0));
  }

  /** Calls at every midnight, when today's count starts again. */
  watchDays(onNewDay: () => void): void {
    clearTimeout(this.#midnight);
    const now = this.#now();
    this.#midnight = setTimeout(() => {
      onNewDay();
      this.watchDays(onNewDay);
    }, new Date(now).setHours(24, 0, 1, 0) - now);
  }

  stop(): void {
    clearTimeout(this.#midnight);
  }

  async uncommitted(): Promise<UncommittedRepo[]> {
    const threads = this.#deps.sessions.list({ limit: THREADS_READ, order: "prompt" });
    const folders = [...new Set(threads.map(({ cwd, worktreePath }) => worktreePath ?? cwd))].slice(0, MOST_FOLDERS);
    const found = (await this.#deps.host.call("git.uncommitted", { folders, since: this.#now() - LATELY_MS })) as UncommittedRepo[];
    const repos = found.slice(0, MOST_REPOS);
    this.#told = new Set(repos.map(({ folder }) => folder));
    return repos;
  }

  async commit(folder: string, files: readonly string[], message: string): Promise<void> {
    if (!this.#told.has(folder) || files.length === 0) throw new Error("There is nothing to commit.");
    await commitIn(this.#deps.host, folder, files, message);
  }
}
